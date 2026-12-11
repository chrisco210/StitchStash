use uuid::Uuid;

use crate::storage::user::User;

pub struct Session {
    id: Uuid,
    user: User,
}

impl Session {
    fn new(user: User) -> Self {
        Self {
            id: Uuid::new_v4(),
            user,
        }
    }
}
