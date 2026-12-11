use async_trait::async_trait;
use tower_sessions::{
    SessionStore,
    session::{Id, Record},
    session_store,
};

#[derive(Debug, Clone)]
pub struct DynamoSessionStore {}

impl DynamoSessionStore {
    pub fn new() -> Self {
        todo!()
    }
}

#[async_trait]
impl SessionStore for DynamoSessionStore {
    async fn create(&self, record: &mut Record) -> session_store::Result<()> {
        todo!()
    }

    async fn save(&self, record: &Record) -> session_store::Result<()> {
        todo!()
    }

    async fn load(&self, session_id: &Id) -> session_store::Result<Option<Record>> {
        todo!()
    }

    async fn delete(&self, session_id: &Id) -> session_store::Result<()> {
        todo!()
    }
}
