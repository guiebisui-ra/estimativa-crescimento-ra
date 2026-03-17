# 📊 Estimativa de Crescimento — Tribo Consumidor | Reclame AQUI

Dashboard interativo que puxa dados em tempo real do Google Sheets.

---

## 🚀 Como publicar (passo a passo)

### Passo 1 — Criar conta no GitHub (se não tiver)
1. Acesse **github.com** e clique em "Sign up"
2. Crie sua conta gratuita

### Passo 2 — Subir o código no GitHub
1. Faça login no GitHub
2. Clique no botão **"+"** no canto superior direito → **"New repository"**
3. Nome: `estimativa-crescimento-ra`
4. Deixe como **Public**
5. Clique **"Create repository"**
6. Na página do repositório, clique **"uploading an existing file"**
7. Arraste TODOS os arquivos desta pasta (package.json, vite.config.js, index.html, src/)
8. Clique **"Commit changes"**

### Passo 3 — Publicar na Vercel (gratuito!)
1. Acesse **vercel.com** e clique "Sign up" → "Continue with GitHub"
2. Autorize a Vercel a acessar seu GitHub
3. Clique **"Add New..." → "Project"**
4. Encontre o repositório `estimativa-crescimento-ra` e clique **"Import"**
5. Não precisa mudar nada nas configurações — a Vercel detecta o Vite automaticamente
6. Clique **"Deploy"**
7. Aguarde ~1 minuto. Pronto! 🎉

Você vai receber um link tipo: `estimativa-crescimento-ra.vercel.app`

### Passo 4 — Compartilhar
- Mande o link para qualquer PM — funciona no celular e computador
- Não precisa de login, não precisa de nada instalado
- Para editar dados: abra o Google Sheets, edite, e clique "Atualizar" no dashboard

---

## 📝 Como funciona

- **Google Sheets** = fonte da verdade (PMs editam aqui)
- **Dashboard** = leitura visual (puxa do Sheets automaticamente)
- Fluxo: Editou no Sheets → Clicou "Atualizar" no dashboard → Dados atualizados

## ⚠️ Importante

A planilha do Google Sheets precisa estar com acesso:
**"Qualquer pessoa com o link pode ver"**

Para configurar:
1. Abra a planilha
2. Clique em "Compartilhar" (canto superior direito)
3. Em "Acesso geral", mude para "Qualquer pessoa com o link"
4. Permissão: "Leitor" (quem tem o link vê, mas só quem você quiser pode editar)

---

## 🛠️ Desenvolvimento local (opcional, pra quem é técnico)

```bash
npm install
npm run dev
```

Abre em http://localhost:5173
