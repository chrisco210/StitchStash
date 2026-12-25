use uuid::Uuid;

#[derive(Debug, Clone, Eq, PartialEq)]
pub struct UserIdentity {
    id: Uuid,
    email: String,
    given_name: String,
    family_name: String,
}

impl UserIdentity {
    #[cfg(test)]
    pub fn new_for_test(id: Uuid, email: &str) -> Self {
        Self {
            id,
            email: email.to_owned(),
            given_name: "Test".to_owned(),
            family_name: "User".to_owned(),
        }
    }

    pub fn id(&self) -> &Uuid {
        &self.id
    }

    pub fn email(&self) -> &str {
        self.email.as_ref()
    }

    pub fn given_name(&self) -> &str {
        self.given_name.as_ref()
    }

    pub fn family_name(&self) -> &str {
        self.family_name.as_ref()
    }
}
