
import { supabase } from "../lib/supabase.js";

// TENTAR ASSUMIR O POSTO DE MESTRE
export async function virarMestre() {

    const { data: { user }, error: authError } =
        await supabase.auth.getUser();

    if (authError || !user) {
        throw new Error("Sem sessão");
    }

    const { error } = await supabase.rpc("virar_mestre");

    if (error) {
        throw new Error(error.message);
    }

    return {
        sucesso: true,
        mensagem: "Você agora é o Mestre!"
    };
}

// VERIFICAR QUEM É O MESTRE
export async function buscarMestre() {

    const { data, error } = await supabase
        .from("profiles")
        .select("id, nome, role")
        .eq("role", "operador")
        .maybeSingle();

    if (error) throw error;

    return data;
}

// VERIFICAR SE O USUÁRIO É O MESTRE
export async function souMestre() {

    const { data: { user }, error: authError } =
        await supabase.auth.getUser();

    if (authError || !user) return false;

    const { data, error } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single();

    if (error) return false;

    return data.role === "operador";
}
