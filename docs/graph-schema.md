# CrimeNet Graph Schema

This document outlines the node labels and edge types used in the Neo4j graph, confirming their 1:1 mapping to the Postgres tables that act as their source of truth.

## Nodes

| Graph Node Label | Postgres Table     | Unique Identifier (Constraint) |
|------------------|--------------------|--------------------------------|
| `Person`         | `Person`           | `id`                           |
| `Phone`          | `Phone`            | `number`                       |
| `Vehicle`        | `Vehicle`          | `plateNumber`                  |
| `Location`       | `Location`         | `id`                           |
| `BankAccount`    | `BankAccount`      | `accountNumber`                |
| `Case`           | `Case`             | `id`                           |
| `PoliceStation`  | `PoliceStation`    | `id`                           |

## Edges

All edges carry a `timestamp`, a `source` evidence ID, and a `confidence` score.

| Graph Edge Type         | Postgres Table            | Source Node    | Target Node   |
|-------------------------|---------------------------|----------------|---------------|
| `Call`                  | `CallRecord`              | `Phone`        | `Phone`       |
| `Transaction`           | `Transaction`             | `BankAccount`  | `BankAccount` |
| `CoOccurrence`          | `CoOccurrence`            | `Person`       | `Case`        |
| `FamilyOrAssociate`     | `FamilyOrAssociate`       | `Person`       | `Person`      |
| `Ownership`             | `Ownership`               | `Person`       | `Vehicle` / `Phone` / `BankAccount` / `Location` |
| `Communication`         | `CallRecord` / Chat data  | `Person`       | `Person`      |
| `PhysicalProximity`     | `PhysicalProximity`       | `Person`       | `Location` / `Person` |
