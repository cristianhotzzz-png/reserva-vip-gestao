# Gestão Reserva VIP no Render

O serviço Node usa o projeto Supabase Reserva VIP. A migração em supabase/migrations já foi aplicada nesse projeto. Cadastre o usuário proprietário cristianhotz@hotmail.com no Supabase Auth, defina a senha por um fluxo seguro e desative inscrições abertas. O acesso às fichas exige o usuário autenticado e a política de segurança do banco.

Publique este código em um repositório privado separado. No Render, conecte o repositório com o Blueprint render.yaml. Informe a chave publicável do projeto, disponível no painel do Supabase. O Render fornece RENDER_EXTERNAL_URL automaticamente. Para executar localmente, use Node 22 ou superior, defina SUPABASE_URL e SUPABASE_PUBLISHABLE_KEY no ambiente e execute npm run build e npm start.

O banco novo começa vazio. Se houver fichas no painel atual, exporte e importe por um canal autenticado antes de trocar o endereço de uso. Preserve identificadores, conteúdo e revisões. Confira a contagem e os contratos após a cópia.
