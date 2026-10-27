# GitHub comparison for CalMargin

Reviewed on 2026-10-06 through the connected GitHub plugin. The app retains its existing original JavaScript/SVG implementation; no upstream application code, databases, branding, or assets are copied.

| Project | Verified reference | Applied improvement |
| --- | --- | --- |
| [OpenNutriTracker](https://github.com/simonoppowa/OpenNutriTracker) (GPLv3) | README food diary, reusable meals and recently logged items; [meal_portion_entity.dart](https://github.com/simonoppowa/OpenNutriTracker/blob/main/lib/features/add_meal/domain/entity/meal_portion_entity.dart) uses food-specific portion weights | Visible search results, recently used foods, duplicate a meal, food-specific household portion choices converted to base units |
| [Waistline](https://github.com/davidhealey/waistline) (GPLv3) | [FAQ](https://github.com/davidhealey/waistline/blob/master/FAQ.md) describes quantity scaling, meal/recipe reuse and preserving historical entries when a recipe changes | Edit the quantity/cooking of an existing entry; copy meals as independent snapshots; a copy never changes its source |
| [wger](https://github.com/wger-project/wger) (AGPLv3) | [ingredient_weight_unit.py](https://github.com/wger-project/wger/blob/master/wger/nutrition/models/ingredient_weight_unit.py) defines food-specific gram weights; [log.py](https://github.com/wger-project/wger/blob/master/wger/nutrition/models/log.py) tracks amount and timestamp | Explicit units and dated journal entries; selection of a past day updates its meal and activity context |

## Calculation boundaries

- Nutrient values remain the prototype's rounded common-food estimates, with explicit raw/cooked and grams/millilitres bases.
- Household portions are labelled approximate; direct weight/volume entry remains available. No blanket density conversion from grams to millilitres.
- Cooking accounts for estimated or entered oil. Added sugar and other ingredients must be entered separately.
- Exercise options reference the [2024 Adult Compendium](https://pacompendium.com/). Subtract only extra energy above resting expenditure: (MET − 1) × 3.5 × kg ÷ 200 × minutes. Stored activity records retain their selected MET and weight.
- Food and exercise history remains session-only in this prototype; no cloud storage or account workflow is implied by these changes.
