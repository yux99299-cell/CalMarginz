# CalMargin food data

The catalogue contains 167 foods: 39 retained common reference entries, 110 added USDA Standard Reference release 28 entries, 17 explicit recipe examples and drinking water.

USDA records retain the original NDB identifiers, English description and values for energy (nutrient 208), carbohydrate (205), protein (203) and fat (204) per 100 g of edible portion. Chinese labels distinguish raw, cooked, drained and edible weights. The selected records are unbranded food items. SR28 is historical reference data, not current product labels or a complete Chinese food composition database.

Source: USDA National Nutrient Database for Standard Reference, release 28. Public data mirrored at <https://github.com/alyssaq/usda-sqlite> (`usda.sql3`). Dataset information: <https://fdc.nal.usda.gov/download-datasets/>. Original USDA dataset: <https://www.ars.usda.gov/Services/docs.htm?docid=8964>. Only selected public food data are included; no third-party application code is copied.

Recipe examples are explicitly marked as estimates. Their ingredient weights total 100 g of a finished-food example; energy and macronutrients are weighted sums of the catalogue ingredients. They describe illustrative compositions, not brand products or laboratory measurements. Oil and sugar are included and extra cooking oil is disabled. The full example recipe is retained on each food record. For exact homemade meals, record the actual ingredients and cooking oil instead.

Low-fat milk and coconut water use USDA per-100-g values with an explicit approximate density of 1 g/ml. Drinks made from example recipes use the same approximate conversion. Household portions are approximate, indicated alongside the gram/ml equivalent. The app does not manufacture actual fibre or micronutrient totals from incomplete data.

Existing food IDs and reference values remain unchanged, so historical records keep working. Calculations are shared by client and server, and the server recomputes saved nutrients from ingredient inputs.
