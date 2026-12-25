use async_trait::async_trait;
use thiserror::Error;
use tower_sessions::Session;
use uuid::Uuid;
use webauthn_rs::prelude::PasskeyRegistration;

use crate::storage::{PasskeyStorageBackend, user::UserIdentity};

const PASSKEY_STATE_KEY: &str = "registration_state";

type PasskeyRegistrationState = (Uuid, PasskeyRegistration);

#[derive(Debug, Clone)]
pub struct SessionPasskeyStorageBackend {
    session: Session,
}

#[derive(Error, Debug)]
pub enum SessionPasskeyStorageBackendError {
    #[error("Session store error")]
    SessionError(#[from] tower_sessions::session::Error),
    #[error("Session not found in store")]
    SessionNotFound,
}

#[async_trait]
impl PasskeyStorageBackend for SessionPasskeyStorageBackend {
    type Error = SessionPasskeyStorageBackendError;

    async fn put_registration(
        &self,
        user_identity: UserIdentity,
        registration: PasskeyRegistration,
    ) -> Result<(), Self::Error> {
        let _: Option<PasskeyRegistrationState> = self.session.remove(PASSKEY_STATE_KEY).await?;

        self.session
            .insert(PASSKEY_STATE_KEY, (user_identity.id(), registration))
            .await
            .map_err(SessionPasskeyStorageBackendError::from)
    }

    async fn get_registration(&self) -> Result<PasskeyRegistration, Self::Error> {
        let (_user_id, reg_state): PasskeyRegistrationState = self
            .session
            .remove(PASSKEY_STATE_KEY)
            .await?
            .ok_or_else(|| SessionPasskeyStorageBackendError::SessionNotFound)?;

        Ok(reg_state)
    }
}

#[cfg(test)]
mod tests {
    use std::sync::Arc;

    use tower_sessions::{
        MemoryStore, SessionStore,
        session::{Id, Record},
        session_store,
    };
    use webauthn_authenticator_rs::{WebauthnAuthenticator, softpasskey::SoftPasskey};
    use webauthn_rs::{
        Webauthn, WebauthnBuilder,
        prelude::{CreationChallengeResponse, Url},
    };

    use super::*;

    mockall::mock! {
        #[derive(Debug)]
        Store {}

        #[async_trait]
        impl SessionStore for Store {
            async fn save(&self, record: &Record) -> session_store::Result<()>;
            async fn load(&self, session_id: &Id) -> session_store::Result<Option<Record>>;
            async fn delete(&self, session_id: &Id) -> session_store::Result<()>;
        }
    }

    fn origin() -> Url {
        Url::parse("http://localhost:3000").unwrap()
    }

    fn webauthn() -> Webauthn {
        WebauthnBuilder::new("localhost", &origin())
            .unwrap()
            .build()
            .unwrap()
    }

    fn user() -> UserIdentity {
        UserIdentity::new_for_test(Uuid::new_v4(), "stitcher@example.com")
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
    async fn put_registration_stores_registration_under_user_id() {
        let user = user();
        let (_, registration) = start(&webauthn(), &user);
        let session = Session::new(None, Arc::new(MemoryStore::default()), None);
        let storage = SessionPasskeyStorageBackend {
            session: session.clone(),
        };

        storage
            .put_registration(user.clone(), registration)
            .await
            .unwrap();

        let (stored_id, _) = session
            .get::<PasskeyRegistrationState>(PASSKEY_STATE_KEY)
            .await
            .unwrap()
            .expect("the session should hold a registration");
        assert_eq!(stored_id, *user.id());
    }

    #[tokio::test]
    async fn put_registration_returns_session_store_error() {
        let user = user();
        let (_, registration) = start(&webauthn(), &user);
        let mut store = MockStore::new();
        store
            .expect_load()
            .once()
            .returning(|_| Err(session_store::Error::Backend("unavailable".to_owned())));
        // A session only reads from its store when it already has an id.
        let session = Session::new(Some(Id::default()), Arc::new(store), None);
        let storage = SessionPasskeyStorageBackend { session };

        let error = storage
            .put_registration(user, registration)
            .await
            .unwrap_err();

        assert!(matches!(
            error,
            SessionPasskeyStorageBackendError::SessionError(
                tower_sessions::session::Error::Store(session_store::Error::Backend(message))
            ) if message == "unavailable"
        ));
    }

    // `PasskeyRegistration` is opaque, so completing the registration is how this
    // test checks that the retrieved state is the one that was stored.
    #[tokio::test]
    async fn get_registration_returns_registration_from_earlier_request() {
        let webauthn = webauthn();
        let user = user();
        let (challenge, registration) = start(&webauthn, &user);
        let store = Arc::new(MemoryStore::default());

        let first_request = Session::new(None, Arc::clone(&store), None);
        SessionPasskeyStorageBackend {
            session: first_request.clone(),
        }
        .put_registration(user.clone(), registration)
        .await
        .unwrap();
        first_request.save().await.unwrap();

        let second_request = Session::new(first_request.id(), store, None);
        let retrieved = SessionPasskeyStorageBackend {
            session: second_request,
        }
        .get_registration()
        .await
        .unwrap();

        // The passkey flow requires user verification, so the authenticator must claim it.
        let credential = SoftPasskey::new(true)
            .do_registration(origin(), challenge)
            .unwrap();
        let passkey = webauthn
            .finish_passkey_registration(&credential, &retrieved)
            .unwrap();
        assert_eq!(passkey.cred_id().as_slice(), credential.raw_id.as_slice());
    }
}
