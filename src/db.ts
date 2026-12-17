import { createClient } from "@supabase/supabase-js";
import { url, key } from "./supabase-config";
export const db = url && key ? createClient(url, key) : null;
