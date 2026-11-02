-- Preserva os IDs e vínculos das denúncias antigas.
UPDATE categorias antiga SET nome = 'Iluminação pública'
WHERE lower(btrim(antiga.nome)) = 'iluminação pública em são paulo'
  AND NOT EXISTS (SELECT 1 FROM categorias WHERE lower(nome) = 'iluminação pública');

UPDATE categorias SET ativo = FALSE
WHERE lower(btrim(nome)) = 'iluminação pública em são paulo';

INSERT INTO categorias (nome, descricao, ativo) VALUES
('Iluminação pública', 'Postes, lâmpadas apagadas e falhas na iluminação.', TRUE),
('Buracos e pavimentação', 'Buracos, asfalto danificado e vias em más condições.', TRUE),
('Lixo e limpeza urbana', 'Descarte irregular, lixo acumulado e falta de limpeza.', TRUE),
('Esgoto e saneamento', 'Esgoto a céu aberto, vazamentos e problemas de saneamento.', TRUE),
('Alagamentos e drenagem', 'Bueiros entupidos, água acumulada e alagamentos.', TRUE),
('Calçadas e acessibilidade', 'Calçadas danificadas, rampas e barreiras de acesso.', TRUE),
('Sinalização de trânsito', 'Placas, faixas e semáforos com problemas.', TRUE),
('Árvores e poda', 'Galhos em risco, árvores caídas e necessidade de poda.', TRUE)
ON CONFLICT (lower(nome)) DO UPDATE SET descricao = EXCLUDED.descricao, ativo = TRUE;
