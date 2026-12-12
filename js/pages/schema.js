
import { supabase } from "../lib/supabase.js";

// BUSCAR PERFIL DO USUÁRIO
export async function buscarPerfil() {
    const { data: { user }, error: authError } =
        await supabase.auth.getUser();

    if (authError || !user) {
        throw new Error("Usuário não autenticado.");
    }

    const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();

    if (error) throw error;

    return data;
}

// VERIFICAR SE É OPERADOR
export async function verificarOperador() {
    const perfil = await buscarPerfil();
    return perfil.role === "operador";
}

// BUSCAR PERFIL POR ID
export async function buscarPerfilPorId(id) {
    const { data, error } = await supabase
        .from("profiles")
        .select("id, nome, email, role")
        .eq("id", id)
        .single();

    if (error) throw error;

    return data;
}

import { supabase } from "../lib/supabase.js";

// LISTAR GRUPOS
export async function listarGrupos() {
    const { data, error } = await supabase
        .from("grupos")
        .select("*")
        .order("id");

    if (error) throw error;

    return data;
}

// BUSCAR GRUPO
export async function buscarGrupo(id) {
    const { data, error } = await supabase
        .from("grupos")
        .select("*")
        .eq("id", id)
        .single();

    if (error) throw error;

    return data;
}

// ATUALIZAR GRUPO
export async function atualizarGrupo(id, dados) {
    const { data, error } = await supabase
        .from("grupos")
        .update({
            nome: dados.nome,
            simbolo: dados.simbolo,
            cor: dados.cor,
            descricao: dados.descricao
        })
        .eq("id", id)
        .select()
        .single();

    if (error) throw error;

    return data;
}

import { supabase } from "../lib/supabase.js";

// CRIAR PERSONAGEM
export async function criarPersonagem(dados) {
    const { data, error } = await supabase
        .from("personagens")
        .insert({
            grupo_id: dados.grupo_id,
            ameaca: dados.ameaca,
            dados: dados.dados || {},
            status: "rascunho"
        })
        .select()
        .single();

    if (error) throw error;

    return data;
}

// LISTAR PERSONAGENS
export async function listarPersonagens() {
    const { data, error } = await supabase
        .from("personagens")
        .select(`
            *,
            grupos (
                id,
                nome,
                simbolo,
                cor
            )
        `)
        .order("criado", { ascending: false });

    if (error) throw error;

    return data;
}

// BUSCAR PERSONAGEM
export async function buscarPersonagem(id) {
    const { data, error } = await supabase
        .from("personagens")
        .select(`
            *,
            grupos (
                id,
                nome,
                simbolo,
                cor
            )
        `)
        .eq("id", id)
        .single();

    if (error) throw error;

    return data;
}

// EDITAR PERSONAGEM
export async function atualizarPersonagem(id, dados) {
    const atualizacao = {};

    if (dados.grupo_id !== undefined)
        atualizacao.grupo_id = dados.grupo_id;

    if (dados.ameaca !== undefined)
        atualizacao.ameaca = dados.ameaca;

    if (dados.dados !== undefined)
        atualizacao.dados = dados.dados;

    if (dados.status !== undefined)
        atualizacao.status = dados.status;

    const { data, error } = await supabase
        .from("personagens")
        .update(atualizacao)
        .eq("id", id)
        .select()
        .single();

    if (error) throw error;

    return data;
}

// EXCLUIR PERSONAGEM
export async function excluirPersonagem(id) {
    const { error } = await supabase
        .from("personagens")
        .delete()
        .eq("id", id);

    if (error) throw error;

    return true;
}

// ENVIAR PERSONAGEM PARA APROVAÇÃO
export async function enviarParaAprovacao(id) {
    return atualizarPersonagem(id, {
        status: "pendente"
    });
}

// APROVAR PERSONAGEM
export async function aprovarPersonagem(id) {
    return atualizarPersonagem(id, {
        status: "aprovado"
    });
}

// REJEITAR PERSONAGEM
export async function rejeitarPersonagem(id) {
    return atualizarPersonagem(id, {
        status: "rejeitado"
    });
}

// ARQUIVAR PERSONAGEM
export async function arquivarPersonagem(id) {
    return atualizarPersonagem(id, {
        status: "arquivado"
    });
}

import { supabase } from "../lib/supabase.js";

// ADICIONAR OBSERVAÇÃO
export async function adicionarObservacao(personagemId, texto) {
    const { data, error } = await supabase
        .from("observacoes")
        .insert({
            personagem: personagemId,
            texto
        })
        .select()
        .single();

    if (error) throw error;

    return data;
}

// LISTAR OBSERVAÇÕES
export async function listarObservacoes(personagemId) {
    const { data, error } = await supabase
        .from("observacoes")
        .select("*")
        .eq("personagem", personagemId)
        .order("criado", { ascending: false });

    if (error) throw error;

    return data;
}

import { supabase } from "../lib/supabase.js";

// LISTAR HISTÓRICO DE UM PERSONAGEM
export async function listarHistorico(personagemId) {
    const { data, error } = await supabase
        .from("historico")
        .select("*")
        .eq("personagem", personagemId)
        .order("criado", { ascending: false });

    if (error) throw error;

    return data;
}

// LISTAR HISTÓRICO COMPLETO
export async function listarHistoricoCompleto() {
    const { data, error } = await supabase
        .from("historico")
        .select("*")
        .order("criado", { ascending: false });

    if (error) throw error;

    return data;
}

import { supabase } from "../lib/supabase.js";

// ENVIAR FOTO
export async function enviarFoto(arquivo) {
    const { data: { user }, error: authError } =
        await supabase.auth.getUser();

    if (authError || !user) {
        throw new Error("Usuário não autenticado.");
    }

    const extensao = arquivo.name.split(".").pop();
    const nomeArquivo = `${crypto.randomUUID()}.${extensao}`;

    const caminho = `${user.id}/${nomeArquivo}`;

    const { data, error } = await supabase.storage
        .from("fotos")
        .upload(caminho, arquivo, {
            contentType: arquivo.type,
            upsert: false
        });

    if (error) throw error;

    return data.path;
}

// BUSCAR FOTO
export async function buscarFoto(caminho) {
    const { data, error } = await supabase.storage
        .from("fotos")
        .createSignedUrl(caminho, 3600);

    if (error) throw error;

    return data.signedUrl;
}

// EXCLUIR FOTO
export async function excluirFoto(caminho) {
    const { error } = await supabase.storage
        .from("fotos")
        .remove([caminho]);

    if (error) throw error;

    return true;
}
