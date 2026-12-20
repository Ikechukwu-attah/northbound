#pragma once
#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "GameFramework/Character.h"
#include "NorthboundMode.generated.h"

class UCameraComponent;
class UMaterialInterface;
class UStaticMesh;
class UProceduralMeshComponent;
class FJsonObject;

UCLASS()
class ANorthboundWalker : public ACharacter {
    GENERATED_BODY()
public:
    ANorthboundWalker();
    virtual void SetupPlayerInputComponent(UInputComponent* Input) override;
private:
    UPROPERTY() UCameraComponent* Camera;
    void Forward(float V);
    void Right(float V);
    void Interact();
};

UCLASS()
class ANorthboundMode : public AGameModeBase {
    GENERATED_BODY()
public:
    ANorthboundMode();
    virtual void BeginPlay() override;
    virtual void Tick(float DeltaSeconds) override;
    void Interact(ANorthboundWalker* Player);
private:
    struct FDoor {
        FVector Street, Room;
        FString Label, Place;
        int32 Building = 0;
    };
    TArray<FDoor> Doors;
    int32 Inside = INDEX_NONE;
    TSharedPtr<FJsonObject> Layouts, AssetCatalog;
    FString AreaId;
    UPROPERTY() TMap<FString, UMaterialInterface*> Materials;
    UPROPERTY() TMap<FString, UStaticMesh*> Props;
    bool LoadArea();
    void BuildRoom(const FDoor& Door, const FString& Kind, int32 Index);
    UMaterialInterface* Mat(const FString& Name);
    void Box(const FVector& Center, const FVector& Size, const FString& Material, bool bCollision=true);
    bool Prop(const FString& Name, FVector Base, FVector Size, float Yaw, bool bCollision);
    void Citizen(const FString& Variant, FVector Feet, float Yaw);
    void Sign(FVector Position, const FString& Text, float Size=30);
};
