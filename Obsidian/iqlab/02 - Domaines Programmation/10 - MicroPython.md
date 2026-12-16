Retour : [[IQ Lab — Cerveau Projet]] | Voir aussi : [[01 - Architecture & Fichiers]], [[02 - Règles & Sécurité]]

## Périmètre pédagogique (`MICROPYTHON`)
- **Débutant** : configuration des broches (`machine.Pin`, `Pin.IN`, `Pin.OUT`), lecture/écriture numérique (`.value()`), temporisations (`time.sleep_ms()`).
- **Intermédiaire** : modulation de largeur d'impulsion (`PWM`, `.freq()`, `.duty_u16()`), conversion analogique (`ADC`, `.read_u16()`), anti-rebond logiciel.
- **Expert** : interruptions matérielles (`Pin.irq`), bus `I2C` / `SPI`, gestion non bloquante (`time.ticks_ms()`, `time.ticks_diff()`).

## Mots-clés rapides (`CODE_KEYWORDS_BY_DOMAIN.MICROPYTHON`)
- `from machine import Pin, PWM, ADC`, `import time`, `Pin(2, Pin.OUT)`, `.value(1)`, `.duty_u16()`, `while True:`, `time.sleep_ms(200)`

## Règle de validation dans IQ Lab
- Validation structurelle sur la syntaxe MicroPython (sans simulation matérielle côté serveur).