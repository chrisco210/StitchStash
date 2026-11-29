use axum::{Router, routing::get};
use lambda_http::Error;
use tower_sessions::{
    Expiry, MemoryStore, SessionManagerLayer, SessionStore, cookie::time::Duration,
};

use crate::{args::Args, routes::threads::threads};
use clap::Parser;
mod args;
mod auth;
mod routes;

const LOCAL_ADDR: &str = "127.0.0.1:3000";

fn session_store(args: &Args) -> impl SessionStore + Clone {
    match args.session_store {
        args::SessionStore::Memory => MemoryStore::default(),
        args::SessionStore::DynamoDb => todo!(),
    }
}

fn router(args: &Args) -> axum::Router {
    let session_layer = SessionManagerLayer::new(session_store(args))
        .with_secure(false)
        .with_expiry(Expiry::OnInactivity(Duration::new(
            args.session_expiry_secs.into(),
            0,
        )));

    Router::new()
        .route("/thread", get(threads))
        .layer(session_layer)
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
