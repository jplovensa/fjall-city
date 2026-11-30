#include "FjallGameMode.h"
#include "Camera/CameraComponent.h"
#include "Components/InputComponent.h"
#include "Components/LightComponent.h"
#include "Components/SkyLightComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/Canvas.h"
#include "Engine/DirectionalLight.h"
#include "Engine/SkyLight.h"
#include "Engine/StaticMeshActor.h"
#include "Engine/World.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "GameFramework/PlayerStart.h"
#include "GameFramework/SpringArmComponent.h"
#include "Kismet/GameplayStatics.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Modules/ModuleManager.h"

namespace
{
const FVector Start(0, 0, 105);
const FVector Press(490, 0, 105);
const FVector Jig(950, 470, 105);
const FVector Dispatch(1680, 80, 105);
const FLinearColor Amber(1.f, .64f, .18f);
}

AFjallRunner::AFjallRunner()
{
    bUseControllerRotationYaw = false;
    GetCharacterMovement()->bOrientRotationToMovement = true;
    GetCharacterMovement()->MaxWalkSpeed = 183.f;
    auto* Boom = CreateDefaultSubobject<USpringArmComponent>(TEXT("Follow boom"));
    Boom->SetupAttachment(GetRootComponent());
    Boom->TargetArmLength = 285.f;
    Boom->SocketOffset = FVector(0, 44, 65);
    Boom->bUsePawnControlRotation = true;
    auto* Camera = CreateDefaultSubobject<UCameraComponent>(TEXT("Follow camera"));
    Camera->SetupAttachment(Boom, USpringArmComponent::SocketName);

    auto* Body = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("Runner body proxy"));
    Body->SetupAttachment(GetRootComponent());
    Body->SetStaticMesh(LoadObject<UStaticMesh>(nullptr, TEXT("/Engine/BasicShapes/Capsule.Capsule")));
    Body->SetRelativeScale3D(FVector(.42, .53, .77));
    Body->SetCollisionEnabled(ECollisionEnabled::NoCollision);
}

void AFjallRunner::SetupPlayerInputComponent(UInputComponent* Input)
{
    Super::SetupPlayerInputComponent(Input);
    Input->BindAxis("Forward", this, &AFjallRunner::Forward);
    Input->BindAxis("Right", this, &AFjallRunner::Right);
    Input->BindAxis("LookYaw", this, &AFjallRunner::AddControllerYawInput);
    Input->BindAxis("LookPitch", this, &AFjallRunner::AddControllerPitchInput);
    Input->BindAxis("Adjust", this, &AFjallRunner::Adjust);
    Input->BindAction("Use", IE_Pressed, this, &AFjallRunner::Use);
    Input->BindAction("RestartRun", IE_Pressed, this, &AFjallRunner::RestartRun);
    Input->BindAction("Sprint", IE_Pressed, this, &AFjallRunner::StartSprint);
    Input->BindAction("Sprint", IE_Released, this, &AFjallRunner::StopSprint);
}

void AFjallRunner::Forward(float Amount)
{
    if (Controller && Amount != 0) AddMovementInput(FRotator(0, Controller->GetControlRotation().Yaw, 0).Vector(), Amount);
}

void AFjallRunner::Right(float Amount)
{
    if (Controller && Amount != 0)
        AddMovementInput(FRotationMatrix(FRotator(0, Controller->GetControlRotation().Yaw, 0)).GetUnitAxis(EAxis::Y), Amount);
}

void AFjallRunner::StartSprint() { GetCharacterMovement()->MaxWalkSpeed = 315.f; }
void AFjallRunner::StopSprint() { GetCharacterMovement()->MaxWalkSpeed = 183.f; }
void AFjallRunner::Adjust(float Amount)
{
    if (Amount != 0)
        if (auto* Mode = GetWorld()->GetAuthGameMode<AFjallGameMode>()) Mode->Adjust(Amount);
}
void AFjallRunner::Use()
{
    if (auto* Mode = GetWorld()->GetAuthGameMode<AFjallGameMode>()) Mode->Use(*this);
}
void AFjallRunner::RestartRun()
{
    if (auto* Mode = GetWorld()->GetAuthGameMode<AFjallGameMode>()) Mode->RestartRun(*this);
}

AFjallGameMode::AFjallGameMode()
{
    DefaultPawnClass = AFjallRunner::StaticClass();
    HUDClass = AFjallHUD::StaticClass();
    PrimaryActorTick.bCanEverTick = true;
    Cube = LoadObject<UStaticMesh>(nullptr, TEXT("/Engine/BasicShapes/Cube.Cube"));
}

void AFjallGameMode::InitGame(const FString& MapName, const FString& Options, FString& ErrorMessage)
{
    Super::InitGame(MapName, Options, ErrorMessage);
    GetWorld()->SpawnActor<APlayerStart>(Start, FRotator::ZeroRotator);
}

AStaticMeshActor* AFjallGameMode::Box(FVector Centre, FVector Size, FLinearColor Colour, bool bSolid)
{
    auto* Actor = GetWorld()->SpawnActor<AStaticMeshActor>(Centre, FRotator::ZeroRotator);
    if (!Actor) return nullptr;
    UStaticMeshComponent* Mesh = Actor->GetStaticMeshComponent();
    Mesh->SetMobility(EComponentMobility::Movable);
    Mesh->SetStaticMesh(Cube);
    Mesh->SetWorldScale3D(Size / 100.f);
    if (!bSolid) Mesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    auto* Base = LoadObject<UMaterialInterface>(nullptr, TEXT("/Engine/BasicShapes/BasicShapeMaterial.BasicShapeMaterial"));
    if (Base)
    {
        auto* Finish = UMaterialInstanceDynamic::Create(Base, Actor);
        Finish->SetVectorParameterValue(TEXT("Color"), Colour);
        Mesh->SetMaterial(0, Finish);
    }
    return Actor;
}

void AFjallGameMode::BeginPlay()
{
    Super::BeginPlay();
    auto* Sun = GetWorld()->SpawnActor<ADirectionalLight>(FVector::ZeroVector, FRotator(-54, -35, 0));
    if (Sun) Sun->GetLightComponent()->SetMobility(EComponentMobility::Movable);
    auto* Fill = GetWorld()->SpawnActor<ASkyLight>();
    if (Fill) Fill->GetLightComponent()->SetMobility(EComponentMobility::Movable);

    Box(FVector(900, 235, -45), FVector(2430, 1380, 90), FLinearColor(.19, .24, .24));
    for (float X : {-325.f, 2125.f})
        Box(FVector(X, 225, 180), FVector(45, 1360, 360), FLinearColor(.19, .26, .25));
    for (float Y : {-440.f, 910.f})
        Box(FVector(900, Y, 180), FVector(2430, 40, 360), FLinearColor(.16, .22, .21));

    Box(FVector(525, 138, 72), FVector(230, 100, 144), FLinearColor(.20, .43, .39));
    Box(FVector(950, 600, 60), FVector(260, 105, 120), FLinearColor(.20, .43, .39));
    Box(FVector(1320, 165, 110), FVector(145, 410, 220), FLinearColor(.27, .32, .31));
    Box(FVector(1750, 190, 58), FVector(200, 90, 116), FLinearColor(.2, .43, .39));
    for (const FVector& Stop : {Press, Jig, Dispatch})
        Box(FVector(Stop.X, Stop.Y, 2), FVector(174, 174, 4), Amber, false);
    Specimen = Box(Jig + FVector(0, 120, 43), FVector(130, 12, 85), FLinearColor(.62, .84, .76), false);
    const FRotator JigAngle(0, (Fjall::FactoryRun::FitTarget - 50.f) * 2.f, 0);
    const FVector FrameCentre = Jig + FVector(0, 120, 43);
    for (float Side : {-1.f, 1.f})
    {
        if (auto* Rail = Box(FrameCentre + JigAngle.RotateVector(FVector(70.f * Side, 0, 0)),
                FVector(4, 8, 94), Amber, false))
            Rail->SetActorRotation(JigAngle);
        if (auto* Rail = Box(FrameCentre + FVector(0, 0, 46.f * Side),
                FVector(145, 8, 4), Amber, false))
            Rail->SetActorRotation(JigAngle);
    }
    Cargo = Box(Start, FVector(40, 30, 22), FLinearColor(.58, .33, .12), false);
    if (Cargo) Cargo->SetActorHiddenInGame(true);
    Beacon = Box(Press + FVector(0, 0, 122), FVector(24, 24, 24), Amber, false);
}

FVector AFjallGameMode::Station() const
{
    if (Run.Current == Fjall::Stage::Calibrate) return Press;
    if (Run.Current == Fjall::Stage::Fit) return Jig;
    return Dispatch;
}

void AFjallGameMode::Tick(float DeltaSeconds)
{
    Super::Tick(DeltaSeconds);
    if (const auto* Runner = UGameplayStatics::GetPlayerPawn(this, 0))
    {
        Run.Tick(DeltaSeconds, Runner->GetVelocity().Size2D() * .01f);
        if (Cargo)
        {
            const bool bCarrying = Run.Current == Fjall::Stage::Carry;
            Cargo->SetActorHiddenInGame(!bCarrying);
            if (bCarrying)
            {
                Cargo->SetActorLocation(Runner->GetActorLocation() + Runner->GetActorForwardVector() * 55.f);
                Cargo->SetActorRotation(Runner->GetActorRotation());
            }
        }
    }
    if (Beacon)
    {
        Beacon->SetActorHiddenInGame(Run.Current == Fjall::Stage::Complete || Run.Current == Fjall::Stage::Failed);
        Beacon->SetActorLocation(Station() + FVector(0, 0, 122));
    }
}

void AFjallGameMode::Use(const AFjallRunner& Runner)
{
    if (Run.Current == Fjall::Stage::Complete || Run.Current == Fjall::Stage::Failed) return;
    if (FVector::Dist2D(Runner.GetActorLocation(), Station()) > 205.f)
    {
        Feedback = TEXT("Approach the marked station.");
        return;
    }
    const auto Before = Run.Current;
    const bool Good = Run.Interact();
    if (!Good) Feedback = Before == Fjall::Stage::Fit ? TEXT("The sample edges are offset.") : TEXT("Outside the band. Wait for the next sweep.");
    else if (Before != Run.Current) Feedback = TEXT("");
    else Feedback = FString::Printf(TEXT("%d / 3 clean cycles"), Run.Hits);
}

void AFjallGameMode::Adjust(float Amount)
{
    const APawn* Pawn = UGameplayStatics::GetPlayerPawn(this, 0);
    if (!Pawn || Run.Current != Fjall::Stage::Fit || FVector::Dist2D(Pawn->GetActorLocation(), Jig) > 205.f) return;
    Run.Adjust(Amount * 37.f * GetWorld()->GetDeltaSeconds());
    if (Specimen) Specimen->SetActorRotation(FRotator(0, (Run.Rotation - 50.f) * 2.f, 0));
}

void AFjallGameMode::RestartRun(AFjallRunner& Runner)
{
    Run = Fjall::FactoryRun{};
    Feedback.Empty();
    Runner.GetCharacterMovement()->StopMovementImmediately();
    Runner.SetActorLocation(Start, false, nullptr, ETeleportType::TeleportPhysics);
    if (Specimen) Specimen->SetActorRotation(FRotator::ZeroRotator);
}

void AFjallHUD::DrawHUD()
{
    Super::DrawHUD();
    const auto* Mode = GetWorld()->GetAuthGameMode<AFjallGameMode>();
    const APawn* Pawn = GetOwningPawn();
    if (!Canvas || !Mode || !Pawn) return;
    const auto& Run = Mode->Run;
    DrawRect(FLinearColor(.025, .057, .051, .91), 24, 27, 412, 153);
    DrawText(TEXT("FJALL CITY / THE FIRST GX-100"), Amber, 41, 43, nullptr, 1.03f);
    FString Objective, Controls;
    switch (Run.Current)
    {
    case Fjall::Stage::Calibrate:
        Objective = FString::Printf(TEXT("Lock production cycle  %d / 3"), Run.Hits);
        Controls = TEXT("Step onto the first marker. F locks the sweep.");
        DrawRect(FLinearColor(.13, .22, .21), 42, 115, 350, 12);
        DrawRect(Amber, 42 + 350 * Run.BandStart, 115, 350 * (Run.BandEnd - Run.BandStart), 12);
        DrawRect(FLinearColor::White, 42 + 350 * Run.Phase(), 111, 3, 20);
        break;
    case Fjall::Stage::Fit:
        Objective = TEXT("Fit the specimen in the assembly jig");
        Controls = TEXT("Q / E rotate. F tests the fit.");
        break;
    case Fjall::Stage::Carry:
        Objective = FString::Printf(TEXT("Deliver sample  /  %.0f%% integrity"), Run.Integrity);
        Controls = TEXT("Walk around the barrier and press F at dispatch.");
        break;
    case Fjall::Stage::Complete:
        Objective = FString::Printf(TEXT("Job complete  /  %d points"), Run.Score());
        Controls = TEXT("R replays the run.");
        break;
    case Fjall::Stage::Failed:
        Objective = TEXT("Sample damaged");
        Controls = TEXT("R repacks the sample. Walking protects it.");
        break;
    }
    DrawText(Objective, FLinearColor::White, 41, 66, nullptr, 1.3f);
    DrawText(Controls, FLinearColor::White, 41, 91);
    if (Run.Current != Fjall::Stage::Complete && Run.Current != Fjall::Stage::Failed)
        DrawText(FString::Printf(TEXT("Station %.1f m    Time %.0f s"),
            FVector::Dist2D(Pawn->GetActorLocation(), Mode->Station()) / 100.f, Run.Elapsed), Amber, 41, 138);
    if (!Mode->Feedback.IsEmpty()) DrawText(Mode->Feedback, FLinearColor::White, 41, 158);
}

IMPLEMENT_PRIMARY_GAME_MODULE(FDefaultGameModuleImpl, FjallCity, "FjallCity");
