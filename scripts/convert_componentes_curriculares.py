#!/usr/bin/env python3
"""
ETL PIPELINE: CONVERSOR DE PLANILHA DE COMPONENTES CURRICULARES SEE-MG (EXCEL PARA JSON)
Varre todas as abas (worksheets) de uma planilha Excel contendo códigos e descrições de componentes curriculares,
unifica os registros e gera o arquivo 'tabela_componentes_curriculares.json'.
"""

import sys
import json
import os
import pandas as pd

def extrair_componentes_excel(caminho_excel: str, caminho_saida_json: str = "tabela_componentes_curriculares.json"):
    if not os.path.exists(caminho_excel):
        print(f"[ERRO ETL] Arquivo Excel não encontrado em: {caminho_excel}")
        sys.exit(1)

    print(f"[ETL COMPONENTES CURRICULARES] Iniciando varredura multi-aba no arquivo: {caminho_excel}")
    
    # Carrega todas as abas do arquivo Excel
    try:
        dict_abas = pd.read_excel(caminho_excel, sheet_name=None, dtype=str)
    except Exception as e:
        print(f"[ERRO ETL] Falha ao ler arquivo Excel com pandas/openpyxl: {e}")
        sys.exit(1)

    dicionario_componentes = {}
    total_linhas_processadas = 0

    colunas_codigo_possiveis = ["codigo", "código", "cod", "cd_componente", "cod_componente", "código componente", "codigo_materia", "cd_materia"]
    colunas_descricao_possiveis = ["descricao", "descrição", "componente", "componente curricular", "materia", "matéria", "nome", "ds_componente"]

    for nome_aba, df in dict_abas.items():
        print(f" -> Processando aba: '{nome_aba}' ({len(df)} linhas)")
        
        # Normaliza nomes de colunas da aba para minúsculas sem espaços nas pontas
        df.columns = [str(col).strip().lower() for col in df.columns]

        # Identifica coluna de código e de descrição
        col_cod = next((c for c in df.columns if any(p in c for p in colunas_codigo_possiveis)), None)
        col_desc = next((c for c in df.columns if any(p in c for p in colunas_descricao_possiveis)), None)

        if not col_cod or not col_desc:
            # Fallback: Se tiver pelo menos 2 colunas, usa a 1ª como código e a 2ª como descrição
            if len(df.columns) >= 2:
                col_cod, col_desc = df.columns[0], df.columns[1]
            else:
                print(f"   [AVISO] Aba '{nome_aba}' ignorada (colunas não identificadas).")
                continue

        for _, row in df.iterrows():
            val_cod = str(row[col_cod]).strip() if pd.notna(row[col_cod]) else ""
            val_desc = str(row[col_desc]).strip() if pd.notna(row[col_desc]) else ""

            # Descarta linhas vazias ou cabeçalhos duplicados
            if not val_cod or val_cod.lower() in ["nan", "none", "null", "código", "codigo"]:
                continue
            if not val_desc or val_desc.lower() in ["nan", "none", "null", "descrição", "descricao"]:
                continue

            # Mapeia no dicionário unificado
            dicionario_componentes[val_cod] = val_desc
            total_linhas_processadas += 1

    print(f"[ETL COMPONENTES CURRICULARES] Sucesso! Mapeados {len(dicionario_componentes)} componentes únicos a partir de {total_linhas_processadas} registros.")

    # Exporta o arquivo JSON limpo
    with open(caminho_saida_json, "w", encoding="utf-8") as f:
        json.dump(dicionario_componentes, f, ensure_ascii=False, indent=2)

    print(f"[ETL COMPONENTES CURRICULARES] Arquivo JSON gerado com sucesso em: {caminho_saida_json}")
    return dicionario_componentes

if __name__ == "__main__":
    caminho_input = sys.argv[1] if len(sys.argv) > 1 else "componentes_curriculares.xlsx"
    caminho_output = sys.argv[2] if len(sys.argv) > 2 else "tabela_componentes_curriculares.json"
    extrair_componentes_excel(caminho_input, caminho_output)
