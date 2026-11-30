#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "GameFramework/GameModeBase.h"
#include "GameFramework/HUD.h"
#include "FactoryRun.h"
#include "FjallGameMode.generated.h"

class AStaticMeshActor;
class UStaticMesh;

UCLASS()
class AFjallRunner : public ACharacter
{
    GENERATED_BODY()
public:
    AFjallRunner();
protected:
    void SetupPlayerInputComponent(UInputComponent* Input) override;
private:
    void Forward(float Amount);
    void Right(float Amount);
    void Adjust(float Amount);
    void Use();
    void RestartRun();
    void StartSprint();
    void StopSprint();
};

UCLASS()
class AFjallHUD : public AHUD
{
    GENERATED_BODY()
    void DrawHUD() override;
};

UCLASS()
class AFjallGameMode : public AGameModeBase
{
    GENERATED_BODY()
public:
    AFjallGameMode();
    void InitGame(const FString& MapName, const FString& Options, FString& ErrorMessage) override;
    void BeginPlay() override;
    void Tick(float DeltaSeconds) override;
    FVector Station() const;
    void Use(const AFjallRunner& Runner);
    void Adjust(float Amount);
    void RestartRun(AFjallRunner& Runner);

    Fjall::FactoryRun Run;
    FString Feedback;
private:
    AStaticMeshActor* Box(FVector Centre, FVector Size, FLinearColor Colour, bool bSolid = true);
    UPROPERTY() TObjectPtr<UStaticMesh> Cube;
    UPROPERTY() TObjectPtr<AStaticMeshActor> Specimen;
    UPROPERTY() TObjectPtr<AStaticMeshActor> Beacon;
    UPROPERTY() TObjectPtr<AStaticMeshActor> Cargo;
};
