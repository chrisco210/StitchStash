use axum::{Router, routing::get};
use lambda_http::Error;
use tower_sessions::{
    Expiry, MemoryStore, SessionManagerLayer, SessionStore, cookie::time::Duration,
};

use crate::{args::Args, routes::threads, storage::session_store::DynamoSessionStore};
use clap::Parser;
mod args;
mod auth;
mod routes;
mod storage;

const LOCAL_ADDR: &str = "127.0.0.1:3000";

fn session_layer<T: SessionStore + Clone>(args: &Args, store: T) -> SessionManagerLayer<T> {
    SessionManagerLayer::new(store)
        .with_secure(false)
        .with_expiry(Expiry::OnInactivity(Duration::new(
            args.session_expiry_secs.into(),
            0,
        )))
}

fn router(args: &Args) -> axum::Router {
    match args.session_store {
        args::SessionStoreType::Memory => Router::new()
            .route("/thread", get(threads::threads))
            .layer(session_layer(args, MemoryStore::default())),
        args::SessionStoreType::DynamoDb => Router::new()
            .route("/thread", get(threads::threads))
            .layer(session_layer(args, DynamoSessionStore::new())),
    }
}

#[tokio::main]
async fn main() -> Result<(), Error> {
    tracing_subscriber::fmt()
        .with_max_level(tracing::Level::TRACE)
        .with_ansi(false)
        .init();
    let args = Args::parse();

    let router = router(&args);

    if args.local_listener {
        tracing::info!("Started server on local listener {LOCAL_ADDR}");
        let l = tokio::net::TcpListener::bind(LOCAL_ADDR).await?;
        axum::serve(l, router).await?
    } else {
        tracing::info!("Started lambda handler");
        lambda_http::run(router).await?;
    }

    Ok(())
}
