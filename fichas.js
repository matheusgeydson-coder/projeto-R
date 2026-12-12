
import { supabase } from "./supabase.js";

// GERAR NÚMERO DO AGENTE
async function gerarNumero() {
    const { data, error } = await supabase.rpc(
        "gerar_numero_agente"
    );

    if (error) throw error;

    return data;
}

// CRIAR AGENTE
export async function criarAgente(dados, usuario, operador = false) {

    const agente = {
        dono: usuario.id,
        tipo: operador ? (dados.tipo || "npc") : "player",
        dados: dados.dados || {}
    };

    const { data, error } = await supabase
        .from("agentes")
        .insert(agente)
        .select()
        .single();

    if (error) throw error;

    return data;
}

// LISTAR AGENTES
export async function listarAgentes(usuario, operador = false) {

    let consulta = supabase
        .from("agentes")
        .select("*");

    if (!operador) {
        consulta = consulta.eq("dono", usuario.id);
    }

    const { data, error } = await consulta;

    if (error) throw error;

    return data;
}

// BUSCAR AGENTE
export async function buscarAgente(id) {

    const { data, error } = await supabase
        .from("agentes")
        .select("*")
        .eq("id", id)
        .single();

    if (error) throw error;

    return data;
}

// ATUALIZAR AGENTE
export async function atualizarAgente(id, novosDados) {

    const { data, error } = await supabase
        .from("agentes")
        .update({
            dados: novosDados.dados
        })
        .eq("id", id)
        .select()
        .single();

    if (error) throw error;

    return data;
}

// EXCLUIR AGENTE
export async function excluirAgente(id) {

    const { error } = await supabase
        .from("agentes")
        .delete()
        .eq("id", id);

    if (error) throw error;

    return true;
}
