/* oda.js'in dışarıya açılan kapısı: pages.dev adresi hesap adını göstermez */
export default { fetch: (istek, env) => env.ODA_SUNUCU.fetch(istek) };
