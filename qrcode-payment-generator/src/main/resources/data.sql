DELETE FROM users WHERE id = 1;
INSERT INTO users (id, balance) VALUES (1, 1000.00);
DELETE FROM users WHERE id = 2;
INSERT INTO users (id, balance) VALUES (2, 1000.00);

DELETE FROM merchants WHERE id = 12345;
INSERT INTO merchants (id, balance) VALUES (12345, 1000.00);