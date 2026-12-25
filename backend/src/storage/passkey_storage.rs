use async_trait::async_trait;
use thiserror::Error;
use tower_sessions::Session;
use webauthn_rs::prelude::PasskeyRegistration;

use crate::storage::{PasskeyStorageBackend, user::UserIdentity};

#[derive(Debug, Clone)]
pub struct SessionPasskeyStorageBackend {
    session: Session,
}

#[derive(Error, Debug, Clone)]
pub enum SessionPasskeyStorageBackendError {}

#[async_trait]
impl PasskeyStorageBackend for SessionPasskeyStorageBackend {
    type Error = SessionPasskeyStorageBackendError;

    async fn put_registration(
        &self,
        user_identity: UserIdentity,
        registration: PasskeyRegistration,
    ) -> Result<(), Self::Error> {
        todo!()
    }

    async fn get_registration(
        &self,
        user_identity: UserIdentity,
    ) -> Result<PasskeyRegistration, Self::Error> {
        todo!()
    }
}
