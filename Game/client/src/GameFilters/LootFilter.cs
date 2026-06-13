using System;
using System.Collections.Generic;
using System.IO;
using Microsoft.Xna.Framework;

namespace FallenEmpire.Client.GameFilters;

public class LootFilter
{
    private static LootFilter? _instance;
    public static LootFilter Instance => _instance ??= new LootFilter();

    private readonly List<LootFilterRule> _rules = new();
    private bool _isEnabled = true;
    private bool _showItems = true;

    public event EventHandler? FilterChanged;

    public bool IsEnabled { get => _isEnabled; set { _isEnabled = value; FilterChanged?.Invoke(this, EventArgs.Empty); } }
    public bool ShowAllItems { get => _showItems; set { _showItems = value; FilterChanged?.Invoke(this, EventArgs.Empty); } }

    private LootFilter() { InitializeDefaultRules(); }

    private void InitializeDefaultRules()
    {
        _rules.Add(new LootFilterRule { Name = "High Value Currency", IsEnabled = true, ItemType = ItemType.Currency, MinTier = 3, DisplayColor = Color.Gold });
        _rules.Add(new LootFilterRule { Name = "Rare Items", IsEnabled = true, Rarity = ItemRarity.Rare, DisplayColor = new Color(255, 255, 0) });
        _rules.Add(new LootFilterRule { Name = "Unique Items", IsEnabled = true, Rarity = ItemRarity.Unique, DisplayColor = new Color(175, 40, 0) });
        _rules.Add(new LootFilterRule { Name = "Legendary", IsEnabled = true, Rarity = ItemRarity.Legendary, DisplayColor = new Color(255, 140, 0) });
    }

    public LootFilterResult EvaluateItem(ItemBase item)
    {
        if (!_isEnabled) return new LootFilterResult { IsVisible = true };
        if (!_showItems) return new LootFilterResult { IsVisible = false };

        for (int i = _rules.Count - 1; i >= 0; i--)
        {
            var rule = _rules[i];
            if (!rule.IsEnabled) continue;
            if (MatchesRule(item, rule))
            {
                return new LootFilterResult
                {
                    IsVisible = rule.Action != LootFilterAction.Hide,
                    DisplayColor = rule.DisplayColor,
                    BorderStyle = rule.BorderStyle,
                    Rule = rule
                };
            }
        }
        return new LootFilterResult { IsVisible = true };
    }

    private bool MatchesRule(ItemBase item, LootFilterRule rule)
    {
        if (rule.Rarity.HasValue && item.Rarity != rule.Rarity.Value) return false;
        if (rule.ItemType.HasValue && item.Type != rule.ItemType.Value) return false;
        if (rule.MinItemLevel > 0 && item.ItemLevel < rule.MinItemLevel) return false;
        if (rule.MinTier > 0 && item.Tier < rule.MinTier) return false;
        return true;
    }

    public void AddRule(LootFilterRule rule) { _rules.Add(rule); FilterChanged?.Invoke(this, EventArgs.Empty); }
    public void RemoveRule(string name) { _rules.RemoveAll(r => r.Name == name); FilterChanged?.Invoke(this, EventArgs.Empty); }
    public void ResetToDefault() { _rules.Clear(); InitializeDefaultRules(); FilterChanged?.Invoke(this, EventArgs.Empty); }
}

public class LootFilterRule
{
    public string Name { get; set; } = "";
    public bool IsEnabled { get; set; } = true;
    public LootFilterAction Action { get; set; } = LootFilterAction.Show;
    public ItemType? ItemType { get; set; }
    public ItemRarity? Rarity { get; set; }
    public int MinItemLevel { get; set; }
    public int MaxItemLevel { get; set; }
    public int MinTier { get; set; }
    public Color? DisplayColor { get; set; }
    public BorderStyle BorderStyle { get; set; } = BorderStyle.Normal;
}

public class LootFilterResult
{
    public bool IsVisible { get; set; } = true;
    public Color? DisplayColor { get; set; }
    public BorderStyle BorderStyle { get; set; } = BorderStyle.Normal;
    public LootFilterRule? Rule { get; set; }
}

public enum LootFilterAction { Show, Hide }
public enum BorderStyle { Normal, Thick, VeryThick, None }

public class ItemBase
{
    public string Id { get; set; } = "";
    public string Name { get; set; } = "";
    public ItemType Type { get; set; }
    public ItemRarity Rarity { get; set; }
    public int ItemLevel { get; set; }
    public int Quality { get; set; }
    public int Tier { get; set; }
}

public enum ItemType { None, Weapon, Armor, Accessory, Consumable, Currency, Gem, Map, Flask, SkillGem }
public enum ItemRarity { Normal, Magic, Rare, Unique, Legendary }
