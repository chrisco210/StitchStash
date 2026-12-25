use thiserror::Error;
use webauthn_rs::{Webauthn, prelude::{self, CreationChallengeResponse}};

use crate::storage::{PasskeyStorageBackend, user::UserIdentity};

#[derive(Error, Debug)]
enum PasskeyError {
    #[error("Webauthn error")]
    WebauthnError(#[from] prelude::WebauthnError),
}

#[derive(Debug)]
struct PasskeyBackend<S: PasskeyStorageBackend> {
    storage: S,
    webauthn: Webauthn,
}

impl<S: PasskeyStorageBackend> PasskeyBackend<S> {
    fn start_registration(&self, user_id: &UserIdentity) -> Result<CreationChallengeResponse, PasskeyError> {
        let (response, registration) = self.webauthn.start_passkey_registration(
            user_id.id().to_owned(),
            user_id.email(),
            user_id.email(),
            None,
        ).map_err(PasskeyError::from)?;

        

        Ok(response)
    }

    fn complete_registration(user_id: &UserIdentity) {
        todo!()
    }
}
