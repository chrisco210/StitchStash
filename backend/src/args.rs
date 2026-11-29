use std::time::Duration;

use clap::Parser;

#[derive(Debug, Clone, clap::ValueEnum)]
pub enum SessionStore {
    File,
    DynamoDb,
}

#[derive(Parser, Debug)]
#[command(version, about, long_about = None)]
pub struct Args {
    #[arg(short, long, default_value_t = false)]
    pub local_listener: bool,
    #[arg(short, long)]
    pub session_store: SessionStore,
    // One day
    #[arg(short, long, default_value_t = 60 * 60 * 24)]
    pub session_expiry_secs: u32,
}
