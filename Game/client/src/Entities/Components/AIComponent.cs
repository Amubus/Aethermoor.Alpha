using System;
using System.Collections.Generic;
using Microsoft.Xna.Framework;
using FallenEmpire.Client.Entities;

namespace FallenEmpire.Client.Entities.Components;

public class AIComponent
{
    public Entity Owner { get; set; } = null!;
    public AIState State { get; set; } = AIState.Idle;
    public AIData Data { get; set; } = new();
    public Entity? Target { get; set; }
    public Vector2? PatrolPoint { get; set; }
    public List<Vector2> PatrolPath { get; set; } = new();
    public float StateTimer { get; set; }
    public float DecisionTimer { get; set; }
    public Dictionary<string, float> SkillCooldowns { get; set; } = new();
    public int CurrentWaypointIndex { get; set; }

    private const float DecisionInterval = 0.5f;

    public void Update(float deltaTime)
    {
        DecisionTimer += deltaTime;
        if (DecisionTimer >= DecisionInterval)
        {
            DecisionTimer = 0;
            MakeDecision();
        }

        ExecuteState(deltaTime);
        UpdateSkillCooldowns(deltaTime);
    }

    private void MakeDecision()
    {
        if (Target == null || !Target.IsVisible)
        {
            FindTarget();
        }

        if (Target != null)
        {
            float distance = GetDistanceToTarget();
            
            if (distance > Data.DetectionRange * 1.5f)
            {
                State = AIState.Idle;
                Target = null;
            }
            else if (distance <= Data.AttackRange)
            {
                State = AIState.Attacking;
            }
            else
            {
                State = AIState.Chasing;
            }
        }
        else
        {
            if (Data.Behavior == AIBehavior.Patrol && PatrolPath.Count > 0)
            {
                State = AIState.Patrolling;
            }
            else
            {
                State = AIState.Idle;
            }
        }
    }

    private void ExecuteState(float deltaTime)
    {
        switch (State)
        {
            case AIState.Idle:
                ExecuteIdle(deltaTime);
                break;
            case AIState.Patrolling:
                ExecutePatrol(deltaTime);
                break;
            case AIState.Chasing:
                ExecuteChase(deltaTime);
                break;
            case AIState.Attacking:
                ExecuteAttack(deltaTime);
                break;
            case AIState.Fleeing:
                ExecuteFlee(deltaTime);
                break;
        }
    }

    private void ExecuteIdle(float deltaTime)
    {
        StateTimer += deltaTime;
        if (StateTimer >= Data.IdleDuration)
        {
            StateTimer = 0;
            if (Data.Behavior == AIBehavior.Patrol)
            {
                State = AIState.Patrolling;
            }
        }
    }

    private void ExecutePatrol(float deltaTime)
    {
        if (PatrolPath.Count == 0) return;

        Vector2 target = PatrolPath[CurrentWaypointIndex];
        Vector2 direction = target - Owner.Position;
        float distance = direction.Length();

        if (distance < 5)
        {
            CurrentWaypointIndex = (CurrentWaypointIndex + 1) % PatrolPath.Count;
        }
        else
        {
            direction.Normalize();
            Owner.Position += direction * Owner.Velocity * deltaTime;
        }
    }

    private void ExecuteChase(float deltaTime)
    {
        if (Target == null) return;

        Vector2 direction = Target.Position - Owner.Position;
        float distance = direction.Length();

        if (distance > Data.AttackRange)
        {
            direction.Normalize();
            Owner.Position += direction * Owner.Velocity * deltaTime;
        }
    }

    private void ExecuteAttack(float deltaTime)
    {
        if (Target == null) return;

        TryUseSkill();
    }

    private void ExecuteFlee(float deltaTime)
    {
        if (Target == null) return;

        Vector2 direction = Owner.Position - Target.Position;
        direction.Normalize();
        Owner.Position += direction * (Owner.Velocity * 1.5f) * deltaTime;

        StateTimer += deltaTime;
        if (StateTimer > Data.FleeDuration)
        {
            State = AIState.Idle;
            StateTimer = 0;
        }
    }

    private void FindTarget()
    {
        float detectionRange = Data.DetectionRange;
        
        if (Target != null && Vector2.Distance(Owner.Position, Target.Position) <= detectionRange)
        {
            return;
        }
        
        Target = null;
        if (Target != null)
        {
            State = AIState.Chasing;
        }
    }

    private float GetDistanceToTarget()
    {
        if (Target == null) return float.MaxValue;
        return (Target.Position - Owner.Position).Length();
    }

    private void TryUseSkill()
    {
        foreach (var skill in Data.Skills)
        {
            if (!SkillCooldowns.TryGetValue(skill, out float cooldown) || cooldown <= 0)
            {
                if (GetDistanceToTarget() <= Data.SkillRanges.GetValueOrDefault(skill, Data.AttackRange))
                {
                    UseSkill(skill);
                    return;
                }
            }
        }
    }

    private void UseSkill(string skillId)
    {
        SkillCooldowns[skillId] = Data.SkillCooldowns.GetValueOrDefault(skillId, 5f);
    }

    private void UpdateSkillCooldowns(float deltaTime)
    {
        foreach (var key in new List<string>(SkillCooldowns.Keys))
        {
            SkillCooldowns[key] -= deltaTime;
        }
    }

    public void SetPatrolPath(List<Vector2> path)
    {
        PatrolPath = path;
        CurrentWaypointIndex = 0;
    }

    public void TriggerAggro(FallenEmpire.Client.Entities.Entity target)
    {
        Target = target;
        State = AIState.Chasing;
    }

    public void TriggerFear(FallenEmpire.Client.Entities.Entity source, float duration)
    {
        State = AIState.Fleeing;
        StateTimer = 0;
        Data.FleeDuration = duration;
        Target = source;
    }
}

public class AIData
{
    public AIBehavior Behavior { get; set; } = AIBehavior.Aggressive;
    public float DetectionRange { get; set; } = 150f;
    public float AttackRange { get; set; } = 30f;
    public float ChaseRange { get; set; } = 200f;
    public float IdleDuration { get; set; } = 3f;
    public float FleeDuration { get; set; } = 5f;
    public List<string> Skills { get; set; } = new();
    public Dictionary<string, float> SkillCooldowns { get; set; } = new();
    public Dictionary<string, float> SkillRanges { get; set; } = new();
    public float WanderRadius { get; set; } = 50f;
    public bool UsesAbilities { get; set; } = true;
    public float AbilityUseChance { get; set; } = 0.3f;
}

public enum AIState
{
    Idle,
    Patrolling,
    Chasing,
    Attacking,
    Fleeing,
    Dead
}

public enum AIBehavior
{
    Passive,
    Aggressive,
    Defensive,
    Patrol,
    Wander
}