
import { supabase } from "./supabase.js";

// CRIAR PERSONAGEM
export async function criarPersonagem(personagem) {

    const { data, error } = await supabase
        .from("personagens")
        .insert({
            ...personagem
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
        .select("*");

    if (error) throw error;

    return data;
}

// BUSCAR PERSONAGEM
export async function buscarPersonagem(id) {

    const { data, error } = await supabase
        .from("personagens")
        .select("*")
        .eq("id", id)
        .single();

    if (error) throw error;

    return data;
}

// ATUALIZAR PERSONAGEM
export async function atualizarPersonagem(id, personagem) {

    const { data, error } = await supabase
        .from("personagens")
        .update({
            ...personagem
        })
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
