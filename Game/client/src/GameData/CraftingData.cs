using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace FallenEmpire.Client.GameData
{
    public class CraftingData
    {
        [JsonPropertyName("crafting_recipes")]
        public List<CraftingRecipe>? Recipes { get; set; }

        [JsonPropertyName("crafting_stations")]
        public List<CraftingStation>? Stations { get; set; }

        [JsonPropertyName("crafting_materials")]
        public List<CraftingMaterial>? Materials { get; set; }

        [JsonPropertyName("currency_items")]
        public List<CurrencyItem>? CurrencyItems { get; set; }

        [JsonPropertyName("crafting_skills")]
        public List<CraftingSkill>? Skills { get; set; }

        [JsonPropertyName("fossil_modifiers")]
        public FossilModifiers? FossilModifiers { get; set; }
    }

    public class CraftingRecipe
    {
        [JsonPropertyName("id")]
        public string Id { get; set; } = "";

        [JsonPropertyName("name")]
        public string Name { get; set; } = "";

        [JsonPropertyName("type")]
        public string Type { get; set; } = "";

        [JsonPropertyName("level_requirement")]
        public int LevelRequirement { get; set; }

        [JsonPropertyName("input_items")]
        public List<RecipeInput>? InputItems { get; set; }

        [JsonPropertyName("output")]
        public RecipeOutput? Output { get; set; }

        [JsonPropertyName("success_rate")]
        public int SuccessRate { get; set; }

        [JsonPropertyName("crafting_station")]
        public string CraftingStation { get; set; } = "";

        [JsonPropertyName("requirements")]
        public Dictionary<string, object>? Requirements { get; set; }

        [JsonPropertyName("possible_outcomes")]
        public List<RecipeOutcome>? PossibleOutcomes { get; set; }

        [JsonPropertyName("mod_restrictions")]
        public List<string>? ModRestrictions { get; set; }
    }

    public class RecipeInput
    {
        [JsonPropertyName("item_id")]
        public string ItemId { get; set; } = "";

        [JsonPropertyName("quantity")]
        public int Quantity { get; set; }
    }

    public class RecipeOutput
    {
        [JsonPropertyName("item_id")]
        public string ItemId { get; set; } = "";

        [JsonPropertyName("quantity")]
        public int Quantity { get; set; }

        [JsonPropertyName("quality")]
        public string? Quality { get; set; }

        [JsonPropertyName("add_socket")]
        public bool AddSocket { get; set; }

        [JsonPropertyName("reroll_implicit")]
        public bool RerollImplicit { get; set; }

        [JsonPropertyName("reroll_explicit")]
        public bool RerollExplicit { get; set; }

        [JsonPropertyName("link_sockets")]
        public bool LinkSockets { get; set; }

        [JsonPropertyName("quality_upgrade")]
        public bool QualityUpgrade { get; set; }

        [JsonPropertyName("guaranteed_prefix")]
        public string? GuaranteedPrefix { get; set; }

        [JsonPropertyName("add_blessed_mod")]
        public bool AddBlessedMod { get; set; }

        [JsonPropertyName("remove_random_affix")]
        public bool RemoveRandomAffix { get; set; }
    }

    public class RecipeOutcome
    {
        [JsonPropertyName("outcome")]
        public string Outcome { get; set; } = "";

        [JsonPropertyName("chance")]
        public int Chance { get; set; }
    }

    public class CraftingStation
    {
        [JsonPropertyName("id")]
        public string Id { get; set; } = "";

        [JsonPropertyName("name")]
        public string Name { get; set; } = "";

        [JsonPropertyName("level")]
        public int Level { get; set; }

        [JsonPropertyName("available_recipes")]
        public List<string>? AvailableRecipes { get; set; }
    }

    public class CraftingMaterial
    {
        [JsonPropertyName("id")]
        public string Id { get; set; } = "";

        [JsonPropertyName("name")]
        public string Name { get; set; } = "";

        [JsonPropertyName("tier")]
        public int Tier { get; set; }

        [JsonPropertyName("source")]
        public string Source { get; set; } = "";
    }

    public class CurrencyItem
    {
        [JsonPropertyName("id")]
        public string Id { get; set; } = "";

        [JsonPropertyName("name")]
        public string Name { get; set; } = "";

        [JsonPropertyName("description")]
        public string Description { get; set; } = "";

        [JsonPropertyName("function")]
        public string Function { get; set; } = "";

        [JsonPropertyName("tier")]
        public int Tier { get; set; }

        [JsonPropertyName("stack_size")]
        public int StackSize { get; set; }
    }

    public class CraftingSkill
    {
        [JsonPropertyName("id")]
        public string Id { get; set; } = "";

        [JsonPropertyName("name")]
        public string Name { get; set; } = "";

        [JsonPropertyName("description")]
        public string Description { get; set; } = "";

        [JsonPropertyName("skill_tree")]
        public string SkillTree { get; set; } = "";

        [JsonPropertyName("level_requirements")]
        public List<SkillLevelUnlock>? LevelRequirements { get; set; }

        [JsonPropertyName("skill_bonuses")]
        public Dictionary<string, CraftingSkillBonus>? SkillBonuses { get; set; }
    }

    public class SkillLevelUnlock
    {
        [JsonPropertyName("level")]
        public int Level { get; set; }

        [JsonPropertyName("unlocks")]
        public List<string>? Unlocks { get; set; }
    }

    public class CraftingSkillBonus
    {
        [JsonPropertyName("per_level")]
        public float PerLevel { get; set; }
    }

    public class FossilModifiers
    {
        [JsonPropertyName("fossil_types")]
        public List<FossilType>? FossilTypes { get; set; }
    }

    public class FossilType
    {
        [JsonPropertyName("id")]
        public string Id { get; set; } = "";

        [JsonPropertyName("name")]
        public string Name { get; set; } = "";

        [JsonPropertyName("effect")]
        public string Effect { get; set; } = "";

        [JsonPropertyName("negative")]
        public bool Negative { get; set; }
    }
}