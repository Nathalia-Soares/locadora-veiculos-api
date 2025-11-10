-- Script de Migração de Dados
-- De: customers, vehicles, rentals
-- Para: clientes, veiculos, locacoes

-- ATENÇÃO: Execute este script somente se você já tem dados nas tabelas antigas!
-- Se você está começando do zero, ignore este script.

-- Passo 1: Verificar se as novas tabelas existem
-- (As tabelas serão criadas automaticamente pelo database.js)

-- Passo 2: Migrar dados de customers para clientes
INSERT INTO clientes (id, nome, email, senha, telefone, cpf, endereco, tipo_usuario, created_at, updated_at)
SELECT 
    id, 
    name as nome, 
    email, 
    password as senha, 
    phone as telefone, 
    cpf, 
    address as endereco, 
    CASE 
        WHEN role = 'admin' THEN 'admin' 
        ELSE 'cliente' 
    END as tipo_usuario,
    created_at, 
    updated_at
FROM customers
WHERE NOT EXISTS (SELECT 1 FROM clientes WHERE clientes.id = customers.id);

-- Passo 3: Migrar dados de vehicles para veiculos
INSERT INTO veiculos (id, marca, modelo, ano, placa, cor, tipo_combustivel, transmissao, avaliacao, descricao, disponivel, created_at, updated_at)
SELECT 
    id, 
    brand as marca, 
    model as modelo, 
    year as ano, 
    plate as placa, 
    color as cor, 
    fuel_type as tipo_combustivel, 
    transmission as transmissao, 
    daily_rate as avaliacao,
    description as descricao, 
    available as disponivel, 
    created_at, 
    updated_at
FROM vehicles
WHERE NOT EXISTS (SELECT 1 FROM veiculos WHERE veiculos.id = vehicles.id);

-- Passo 4: Migrar dados de rentals para locacoes
INSERT INTO locacoes (id, cliente_id, veiculo_id, data_inicio, data_fim, valor_total, status, created_at, updated_at)
SELECT 
    id, 
    customer_id as cliente_id, 
    vehicle_id as veiculo_id, 
    start_date as data_inicio, 
    end_date as data_fim, 
    total_amount as valor_total,
    CASE 
        WHEN status = 'pending' THEN 'pendente'
        WHEN status = 'active' THEN 'ativa'
        WHEN status = 'completed' THEN 'concluida'
        WHEN status = 'cancelled' THEN 'cancelada'
        ELSE 'pendente'
    END as status,
    created_at, 
    updated_at
FROM rentals
WHERE NOT EXISTS (SELECT 1 FROM locacoes WHERE locacoes.id = rentals.id);

-- Passo 5: Verificar se os dados foram migrados corretamente
SELECT 'Clientes' as Tabela, COUNT(*) as Total FROM clientes
UNION ALL
SELECT 'Veiculos' as Tabela, COUNT(*) as Total FROM veiculos
UNION ALL
SELECT 'Locacoes' as Tabela, COUNT(*) as Total FROM locacoes;

-- Passo 6: OPCIONAL - Remover tabelas antigas
-- ATENÇÃO: Execute apenas depois de confirmar que todos os dados foram migrados corretamente!
-- E certifique-se de ter um backup completo antes de executar!

-- DROP TABLE IF EXISTS rentals;
-- DROP TABLE IF EXISTS vehicles;
-- DROP TABLE IF EXISTS customers;

-- Passo 7: Resetar auto_increment se necessário
-- ALTER TABLE clientes AUTO_INCREMENT = 1;
-- ALTER TABLE veiculos AUTO_INCREMENT = 1;
-- ALTER TABLE locacoes AUTO_INCREMENT = 1;
