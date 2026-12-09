-- Estrutura inferida das consultas do server.js.
-- Compare com o seu banco real (SHOW CREATE TABLE tickets;) e ajuste se for diferente.
CREATE TABLE IF NOT EXISTS tickets (
    id INT AUTO_INCREMENT PRIMARY KEY,
    assunto VARCHAR(255) NOT NULL,
    data_criacao DATETIME NOT NULL,
    status VARCHAR(50) NOT NULL,
    responsavel VARCHAR(100) NOT NULL,
    tipo_problema VARCHAR(100),
    nivel_urgencia VARCHAR(50),
    setor VARCHAR(100),
    usuario VARCHAR(100)
);

CREATE TABLE IF NOT EXISTS mensagens (
    id INT AUTO_INCREMENT PRIMARY KEY,
    ticket_id INT NOT NULL,
    autor VARCHAR(100),
    conteudo TEXT,
    data_envio DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (ticket_id) REFERENCES tickets(id)
);
