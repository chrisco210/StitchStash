use thiserror::Error;
use webauthn_rs::{
    Webauthn,
    prelude::{self, CreationChallengeResponse, Passkey, RegisterPublicKeyCredential},
};

use crate::storage::{
    PasskeyStorageBackend, passkey_storage::SessionPasskeyStorageBackendError, user::UserIdentity,
};

#[derive(Error, Debug)]
enum PasskeyError {
    #[error("Webauthn error")]
    WebauthnError(#[from] prelude::WebauthnError),
    #[error("Storage error")]
    StorageError(#[from] SessionPasskeyStorageBackendError),
}

#[derive(Debug)]
struct PasskeyBackend<'a, S: PasskeyStorageBackend> {
    storage: S,
    webauthn: &'a Webauthn,
}

impl<'a, S: PasskeyStorageBackend> PasskeyBackend<'a, S>
where
    PasskeyError: From<<S as PasskeyStorageBackend>::Error> + From<prelude::WebauthnError>,
{
    async fn start_registration(
        &self,
        user_id: UserIdentity,
    ) -> Result<CreationChallengeResponse, PasskeyError> {
        let (response, registration) = self.webauthn.start_passkey_registration(
            user_id.id().to_owned(),
            user_id.email(),
            user_id.email(),
            None,
        )?;

        self.storage.put_registration(user_id, registration).await?;

        Ok(response)
    }

    async fn complete_registration(
        &self,
        user_id: UserIdentity,
        credential: &RegisterPublicKeyCredential,
    ) -> Result<Passkey, PasskeyError> {
        let registration_state = self.storage.get_registration(user_id).await?;

        self.webauthn
            .finish_passkey_registration(credential, &registration_state)
            .map_err(PasskeyError::from)
    }
}

#[cfg(test)]
mod tests {
    use std::sync::{Arc, Mutex};

    use mockall::predicate::{always, eq};
    use uuid::Uuid;
    use webauthn_authenticator_rs::{WebauthnAuthenticator, softpasskey::SoftPasskey};
    use webauthn_rs::{
        WebauthnBuilder,
        prelude::{PasskeyRegistration, Url},
    };

    use super::*;
    use crate::storage::MockPasskeyStorageBackend;

    const RP_ID: &str = "localhost";
    const ORIGIN: &str = "http://localhost:3000";
    const OTHER_ORIGIN: &str = "http://localhost:4000";

    fn origin() -> Url {
        Url::parse(ORIGIN).unwrap()
    }

    fn webauthn() -> Webauthn {
        WebauthnBuilder::new(RP_ID, &origin())
            .unwrap()
            .build()
            .unwrap()
    }

    fn user() -> UserIdentity {
        UserIdentity::new_for_test(Uuid::new_v4(), "stitcher@example.com")
    }

    /// Answers a challenge the way a browser and authenticator at `origin` would.
    fn register(challenge: CreationChallengeResponse, origin: Url) -> RegisterPublicKeyCredential {
        // The passkey flow requires user verification, so the authenticator must claim it.
        SoftPasskey::new(true)
            .do_registration(origin, challenge)
            .unwrap()
    }

    /// Returns a mock that expects one `get_registration` call for `user`.
    fn storage_returning(
        user: &UserIdentity,
        registration: PasskeyRegistration,
    ) -> MockPasskeyStorageBackend {
        let mut storage = MockPasskeyStorageBackend::new();
        storage
            .expect_get_registration()
            .with(eq(user.clone()))
            .once()
            .return_once(move |_| Ok(registration));
        storage
    }

    fn start(
        webauthn: &Webauthn,
        user: &UserIdentity,
    ) -> (CreationChallengeResponse, PasskeyRegistration) {
        webauthn
            .start_passkey_registration(*user.id(), user.email(), user.email(), None)
            .unwrap()
    }

    #[tokio::test]
    async fn start_registration_returns_challenge_for_user() {
        let webauthn = webauthn();
        let user = user();
        let mut storage = MockPasskeyStorageBackend::new();
        storage
            .expect_put_registration()
            .with(eq(user.clone()), always())
            .once()
            .returning(|_, _| Ok(()));
        let backend = PasskeyBackend {
            storage,
            webauthn: &webauthn,
        };

        let options = backend
            .start_registration(user.clone())
            .await
            .unwrap()
            .public_key;

        assert_eq!(options.rp.id, RP_ID);
        assert_eq!(options.user.id.as_slice(), user.id().as_bytes());
        assert_eq!(options.user.name, user.email());
        assert_eq!(options.user.display_name, user.email());
    }

    // `PasskeyRegistration` is opaque, so completing the registration is how this
    // test checks that the stored state matches the returned challenge.
    #[tokio::test]
    async fn registration_completes_with_state_stored_by_start() {
        let webauthn = webauthn();
        let user = user();
        let stored = Arc::new(Mutex::new(None));
        let mut storage = MockPasskeyStorageBackend::new();
        let slot = Arc::clone(&stored);
        storage
            .expect_put_registration()
            .with(eq(user.clone()), always())
            .once()
            .returning(move |_, registration| {
                *slot.lock().unwrap() = Some(registration);
                Ok(())
            });
        storage
            .expect_get_registration()
            .with(eq(user.clone()))
            .once()
            .returning(move |_| Ok(stored.lock().unwrap().clone().unwrap()));
        let backend = PasskeyBackend {
            storage,
            webauthn: &webauthn,
        };

        let challenge = backend.start_registration(user.clone()).await.unwrap();
        let credential = register(challenge, origin());
        let passkey = backend
            .complete_registration(user, &credential)
            .await
            .unwrap();

        assert_eq!(passkey.cred_id().as_slice(), credential.raw_id.as_slice());
    }

    #[tokio::test]
    async fn complete_registration_rejects_credential_for_another_challenge() {
        let webauthn = webauthn();
        let user = user();
        let (challenge, _) = start(&webauthn, &user);
        let (_, other_registration) = start(&webauthn, &user);
        let credential = register(challenge, origin());
        let backend = PasskeyBackend {
            storage: storage_returning(&user, other_registration),
            webauthn: &webauthn,
        };

        let result = backend.complete_registration(user, &credential).await;

        assert!(result.is_err());
    }

    #[tokio::test]
    async fn complete_registration_rejects_credential_from_another_origin() {
        let webauthn = webauthn();
        let user = user();
        let (challenge, registration) = start(&webauthn, &user);
        let credential = register(challenge, Url::parse(OTHER_ORIGIN).unwrap());
        let backend = PasskeyBackend {
            storage: storage_returning(&user, registration),
            webauthn: &webauthn,
        };

        let result = backend.complete_registration(user, &credential).await;

        assert!(result.is_err());
    }
}
