use axum::{Router, routing::get};
use lambda_http::{Error, IntoResponse, Request, RequestExt, service_fn};

use crate::{args::Args, routes::threads::threads};
use clap::Parser;
mod args;
mod routes;

fn router() -> axum::Router {
    Router::new()
        .route("/thread", get(threads))
}

#[tokio::main]
async fn main() -> Result<(), Error> {
    let args = Args::parse();

    let router = router();

    if args.local_listener {
        let l = tokio::net::TcpListener::bind("127.0.0.1:3000").await?;
        axum::serve(l, router).await?
    } else {
        lambda_http::run(router).await?;
    }

    Ok(())
}

async fn hello(request: Request) -> Result<impl IntoResponse, std::convert::Infallible> {
    let _context = request.lambda_context_ref();

    Ok(format!(
        "hello {}",
        request
            .query_string_parameters_ref()
            .and_then(|params| params.first("name"))
            .unwrap_or_else(|| "stranger")
    ))
}
