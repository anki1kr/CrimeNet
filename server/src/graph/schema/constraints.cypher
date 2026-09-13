CREATE CONSTRAINT person_id_unique IF NOT EXISTS FOR (p:Person) REQUIRE p.id IS UNIQUE;
CREATE CONSTRAINT phone_number_unique IF NOT EXISTS FOR (p:Phone) REQUIRE p.number IS UNIQUE;
CREATE CONSTRAINT vehicle_platenumber_unique IF NOT EXISTS FOR (v:Vehicle) REQUIRE v.plateNumber IS UNIQUE;
CREATE CONSTRAINT bankaccount_accountnumber_unique IF NOT EXISTS FOR (b:BankAccount) REQUIRE b.accountNumber IS UNIQUE;
CREATE CONSTRAINT case_id_unique IF NOT EXISTS FOR (c:Case) REQUIRE c.id IS UNIQUE;
