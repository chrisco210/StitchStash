use async_trait::async_trait;
use webauthn_rs::prelude::PasskeyRegistration;

use crate::storage::user::UserIdentity;

pub mod passkey_storage;
pub mod session;
pub mod session_store;
pub mod user;

#[cfg_attr(test, mockall::automock(type Error = passkey_storage::SessionPasskeyStorageBackendError;))]
#[async_trait]
pub trait PasskeyStorageBackend {
    type Error;

    async fn put_registration(
        &self,
        user_identity: UserIdentity,
        registration: PasskeyRegistration,
    ) -> Result<(), Self::Error>;

    async fn get_registration(
        &self,
        user_identity: UserIdentity,
    ) -> Result<PasskeyRegistration, Self::Error>;
}
