# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

People who want to compare investment funds and cryptocurrencies without needing trading experience.

## Product Purpose

FundStats helps people find an instrument, compare its returns with others and inspect its history.

## Operating Context

The web app reads scheduled snapshots from Postgres. Visitors can use it on a phone or desktop. The existing entry point opens mBank funds. The first visit prioritizes comparing mBank funds, with crypto one tap away. Keep the order easy to change.

## Capabilities and Constraints

Keep all four sources, sortable tables, fund category and risk, crypto market cap, search, prominent moves, instrument history and both light and dark themes. Preserve the currency of each source and the provider's own risk terminology.

## Evidence on Hand

The shared API defines snapshots and history. The collector fixtures provide examples of provider data. Screenshots from local sample data illustrate behavior only.

## Product Principles

- Make comparisons legible without financial shorthand.
- Keep the source, period and age of a figure clear.
- Keep the path from an overview to a single history short.
