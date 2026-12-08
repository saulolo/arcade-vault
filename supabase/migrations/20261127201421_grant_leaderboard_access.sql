-- SPEC 05: el proyecto no concede privilegios por defecto a las tablas nuevas.
-- RLS filtra filas, pero sin GRANT la Data API responde 401. Mismo alcance que las policies:
-- lectura pública de games y scores; inserción pública solo en scores; sin update/delete.
grant select on public.games to anon, authenticated;
grant select, insert on public.scores to anon, authenticated;
