# Protección de main

Estado: configuración preparada. Estos archivos no activan reglas de GitHub por sí solos.

## Activación

1. Habilitar GitHub Pro para mantener privada esta repo.
2. Fusionar esta rama para que .github/CODEOWNERS esté en main.
3. Descargar main.json y, en Settings > Rules > Rulesets, importar el JSON.
4. Confirmar que la regla main-owner-approval esté Active y apunte a refs/heads/main.
5. Comprobar en un PR de un colaborador que la aprobación de tsnjuancho sea obligatoria.

## Reglas

- Todo cambio a main pasa por un PR.
- El único propietario de todo el código es tsnjuancho.
- Los commits nuevos invalidan aprobaciones anteriores.
- Solo tsnjuancho puede descartar revisiones.
- Deben resolverse las conversaciones.
- Se bloquean los force pushes y la eliminación de main.
- Solo tsnjuancho puede omitir requisitos desde un PR, para poder fusionar sus propios cambios: GitHub no permite aprobar el PR propio. Esta excepción no permite pushes directos.

Invitar a los desarrolladores como colaboradores, sin acceso administrativo ni excepciones al ruleset. No agregar otros propietarios en CODEOWNERS si la aprobación debe seguir siendo exclusiva.
