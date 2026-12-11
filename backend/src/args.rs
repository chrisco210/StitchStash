use std::time::Duration;

use clap::Parser;

#[derive(Debug, Clone, clap::ValueEnum)]
pub enum SessionStoreType {
    Memory,
    DynamoDb,
}

#[derive(Parser, Debug)]
#[command(version, about, long_about = None)]
pub struct Args {
    #[arg(long, default_value_t = false)]
    pub local_listener: bool,
    #[arg(long)]
    pub session_store: SessionStoreType,
    // One day
    #[arg(long, default_value_t = 60 * 60 * 24)]
    pub session_expiry_secs: u32,
}
