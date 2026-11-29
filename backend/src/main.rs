use axum::{Router, routing::get};
use lambda_http::Error;

use crate::{args::Args, routes::threads::threads};
use clap::Parser;
mod args;
mod routes;

const LOCAL_ADDR: &str = "127.0.0.1:3000";

fn router() -> axum::Router {
    Router::new()
        .route("/thread", get(threads))
}

#[tokio::main]
async fn main() -> Result<(), Error> {
    tracing_subscriber::fmt()
        .with_max_level(tracing::Level::INFO)
        .with_ansi(false)
        .init();
    let args = Args::parse();

    let router = router();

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
