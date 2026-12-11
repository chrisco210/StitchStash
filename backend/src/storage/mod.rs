use async_trait::async_trait;

pub mod session;
pub mod user;

#[async_trait]
pub trait StorageBackend {
    type Error;
    type Key;

    async fn put_session(&self, session: session::Session) -> Result<(), Self::Error>;

    async fn get_session(&self, key: &Self::Key) -> Result<session::Session, Self::Error>;
}
