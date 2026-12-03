# Contribuir a DataCanvas

Abre una issue con un caso de uso concreto o una reproducción mínima. Para errores de importación, comparte un archivo pequeño con datos ficticios y explica el resultado esperado. No adjuntes información privada.

1. Crea una rama para una mejora acotada.
2. Mantén separados el tratamiento de datos y la interfaz.
3. Añade una regresión si corriges un error de importación, cálculo o exportación.
4. Ejecuta `npm test` y `npm run build`.
5. Si cambias la interfaz, comprueba el flujo afectado con teclado y en pantallas estrechas.
6. Describe el problema, la solución y la validación en la PR.

No incluyas `node_modules`, `dist`, credenciales o archivos reales de usuarios. Los ejemplos deben ser ficticios. El formato de fuente se aplica con `npx prettier --write src`.

La coautoría se acredita mediante `Co-authored-by` solo a quienes hayan participado realmente, con una identidad asociada a su cuenta de GitHub. Las contribuciones se mantienen bajo la licencia MIT del repositorio.
