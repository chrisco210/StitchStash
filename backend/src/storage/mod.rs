use async_trait::async_trait;
use serde::{Deserialize, Serialize, de::DeserializeOwned};
use thiserror::Error;
use uuid::Uuid;
use webauthn_rs::prelude::PasskeyRegistration;

use crate::storage::user::UserIdentity;

pub mod data_client;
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

    async fn get_registration(&self) -> Result<PasskeyRegistration, Self::Error>;
}

#[derive(Debug, Error)]
pub enum DataClientError {
    #[error("Item not found")]
    NotFound
}

type DataClientResult<T> = Result<T, DataClientError>;

#[derive(Debug, Clone)]
pub enum ObjectKind {
    Users,
    Threads,
    Patterns,
}

#[async_trait]
pub trait DataObject: Sized + Send + Sync {
    type Key: Serialize + DeserializeOwned + Send + Sync;
    const KIND: ObjectKind;

    fn key(&self) -> Self::Key;
}

#[async_trait]
pub trait DataClient {
    async fn put<O: DataObject>(&self, item: &O) -> DataClientResult<()>;

    async fn get<O: DataObject>(&self, key: &O::Key) -> DataClientResult<O>;

    async fn delete<O: DataObject>(&self, key: &O::Key) -> DataClientResult<()>;
}
