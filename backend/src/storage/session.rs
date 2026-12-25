use uuid::Uuid;

use crate::storage::user::UserIdentity;

pub struct Session {
    id: Uuid,
    user: UserIdentity,
}

impl Session {
    fn new(user: UserIdentity) -> Self {
        Self {
            id: Uuid::new_v4(),
            user,
        }
    }
}
