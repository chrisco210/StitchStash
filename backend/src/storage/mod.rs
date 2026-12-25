use async_trait::async_trait;

pub mod session;
pub mod user;
pub mod session_store;

#[async_trait]
pub trait PasskeyStorageBackend {
    type Error;
    type Key;

    async fn put_session(&self, session: session::Session) -> Result<(), Self::Error>;

    async fn get_session(&self, key: &Self::Key) -> Result<session::Session, Self::Error>;
}
