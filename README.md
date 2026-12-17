# Garagem Tuning

App de Windows para montar e modificar carros em 3D: escolha um dos 15 carros, mude cor, rodas,
suspensão, motor e interior, gire a câmera 360° e gere a lista de compras das peças com links para as lojas.

## Baixar

Pegue o instalador mais novo em **[Releases](../../releases/latest)** (`Garagem-Tuning-Setup-X.Y.Z.exe`).

## Atualizações automáticas

A partir da versão 1.3.0, o app procura versões novas nesta página de Releases sozinho:
ao abrir e a cada 6 horas. Quando encontra, mostra um aviso com o botão **Atualizar agora**,
baixa o instalador, instala por cima e abre de novo. Os projetos salvos continuam.

Para lançar uma versão nova: aumente `version` no `package.json` (e em `build/installer.nsi`),
gere o instalador e publique uma Release com a tag `vX.Y.Z` e o `.exe` anexado.

## Gerar o instalador

1. Node.js 22+ e `npm install`
2. Coloque os modelos 3D em `app/cars/` (veja `app/cars/LEIA-ME.txt`)
3. No Windows: `npx electron-builder --win nsis --x64`
   No Linux (sem Wine): `npx electron-builder --win dir --x64` e depois `makensis build/installer.nsi`

## Créditos

Os modelos 3D são de uso não comercial e pertencem aos seus autores (lista completa em `app/CREDITOS.txt`).
Marcas e nomes dos carros pertencem aos seus donos; o app não tem ligação com as montadoras.
Feito com Electron, three.js e a fonte Archivo.
