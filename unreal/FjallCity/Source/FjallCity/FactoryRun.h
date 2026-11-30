#pragma once

#include <cmath>

namespace Fjall
{
enum class Stage { Calibrate, Fit, Carry, Complete, Failed };

struct FactoryRun
{
    static constexpr float CycleSeconds = 1.65f;
    static constexpr float BandStart = .53f;
    static constexpr float BandEnd = .72f;
    static constexpr float FitTarget = 62.f;
    static constexpr float FitTolerance = 3.f;

    Stage Current = Stage::Calibrate;
    int Hits = 0;
    int Deductions = 0;
    float Elapsed = 0.f;
    float Sweep = 0.f;
    float Rotation = 50.f;
    float Integrity = 100.f;

    float Phase() const { return std::fmod(Sweep / CycleSeconds, 1.f); }

    void Tick(float Seconds, float Speed)
    {
        if (Current == Stage::Complete || Current == Stage::Failed) return;
        Elapsed += Seconds;
        if (Current == Stage::Calibrate) Sweep += Seconds;
        if (Current == Stage::Carry && Speed > 2.05f)
        {
            Integrity -= (Speed - 2.05f) * 21.f * Seconds;
            if (Integrity <= 0.f)
            {
                Integrity = 0.f;
                Current = Stage::Failed;
            }
        }
    }

    void Adjust(float Delta)
    {
        if (Current != Stage::Fit) return;
        Rotation += Delta;
        if (Rotation < 0.f) Rotation = 0.f;
        if (Rotation > 100.f) Rotation = 100.f;
    }

    bool Interact()
    {
        switch (Current)
        {
        case Stage::Calibrate:
        {
            const bool Good = Phase() >= BandStart && Phase() <= BandEnd;
            Sweep = 0.f;
            if (!Good) { Deductions += 3; return false; }
            if (++Hits == 3) Current = Stage::Fit;
            return true;
        }
        case Stage::Fit:
            if (std::abs(Rotation - FitTarget) > FitTolerance) { Deductions += 3; return false; }
            Current = Stage::Carry;
            return true;
        case Stage::Carry:
            Current = Stage::Complete;
            return true;
        default:
            return false;
        }
    }

    int Score() const
    {
        const int Value = 100 - Deductions - static_cast<int>((100.f - Integrity) / 4.f) - (Elapsed > 75.f ? 10 : 0);
        return Value > 0 ? Value : 0;
    }
};
}
