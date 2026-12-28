// Makes the build fail if a client component ever imports this file.
import "server-only";
import { parseEnv } from "./schema";
import {
  appEnvSchema,
  cronEnvSchema,
  emailEnvSchema,
  openAiEnvSchema,
  operatorEnvSchema,
  supabaseAdminEnvSchema,
  whatsAppEnvSchema,
} from "./server-schema";

// Functions rather than constants, so a missing key fails when it is needed,
// not while building pages that never use it.
export const getSupabaseAdminEnv = () => parseEnv(supabaseAdminEnvSchema, process.env);
export const getOpenAiEnv = () => parseEnv(openAiEnvSchema, process.env);
export const getEmailEnv = () => parseEnv(emailEnvSchema, process.env);
export const getWhatsAppEnv = () => parseEnv(whatsAppEnvSchema, process.env);
export const getOperatorEnv = () => parseEnv(operatorEnvSchema, process.env);
export const getCronEnv = () => parseEnv(cronEnvSchema, process.env);
export const getAppEnv = () => parseEnv(appEnvSchema, process.env);
