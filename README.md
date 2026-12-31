# Luana Christina Beauty

Site de apresentação e agendamento online para **Luana Christina Beauty** (União da Vitória – PR), com painel administrativo (**Área da Luana**) para gestão de horários, serviços e configurações do estúdio.

## Funcionalidades

- **Site público (`/`)**: serviços (**Maquiagem**, **Cílios**, **Sobrancelhas**), calendário com dias úteis e folgas no fuso `America/Sao_Paulo`, detecção automática de conflitos de horário e geração de mensagem pronta para o WhatsApp.
- **Área da Luana (`/admin`)**: login protegido por senha (`scrypt` + sessões no PostgreSQL com limite de tentativas), gestão de horários, cadastro/edição de serviços, configuração do estúdio (WhatsApp, Instagram, horários, dias úteis e folgas) e troca de senha.

## Como publicar na Vercel com Neon (PostgreSQL)

1. Acesse [vercel.com](https://vercel.com) e importe este repositório (`luanachristina_beauty`).
2. Antes de concluir (ou em **Storage** no painel do projeto), conecte um banco **Neon Postgres** gratuito — isso cria automaticamente a variável de ambiente `DATABASE_URL`.
3. Faça o **Deploy**: o comando `npm run build` já compila o app e executa `npm run db:migrate` (`scripts/migrate.mjs`), criando automaticamente as tabelas `studio`, `services`, `appointments`, `admin_sessions` e `admin_attempts`.

> **Importante:** O arquivo `migrations/0003_admin_password.sql` contém o hash da senha padrão da Área da Luana. Assim que publicar, acesse `/admin`, entre e troque a senha na aba **Estúdio**.

## Desenvolvimento local

```bash
npm install
npm run dev
```

Sem a variável `DATABASE_URL`, o app usa automaticamente um banco PostgreSQL embutido em memória (**PGLite**), ideal para testes locais.
