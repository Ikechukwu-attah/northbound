#include "NorthboundMode.h"
#include "Camera/CameraComponent.h"
#include "Components/CapsuleComponent.h"
#include "Components/BoxComponent.h"
#include "Components/PointLightComponent.h"
#include "Materials/Material.h"
#include "Components/InputComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Components/SkeletalMeshComponent.h"
#include "Engine/SkeletalMesh.h"
#include "Engine/SkeletalMeshActor.h"
#include "Animation/AnimSequence.h"
#include "Components/TextRenderComponent.h"
#include "Engine/Engine.h"
#include "Engine/StaticMeshActor.h"
#include "Engine/TextRenderActor.h"
#include "Engine/World.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "GameFramework/PlayerController.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "Misc/CommandLine.h"
#include "Misc/Parse.h"
#include "Serialization/JsonReader.h"
#include "Serialization/JsonSerializer.h"
#include "Dom/JsonObject.h"
#include "Materials/MaterialInterface.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "ProceduralMeshComponent.h"
#include "Kismet/GameplayStatics.h"

namespace {
using J = TSharedPtr<FJsonValue>;
TSharedPtr<FJsonObject> ReadData(const FString& Name) {
    FString Text;
    TSharedPtr<FJsonObject> Root;
    if (!FFileHelper::LoadFileToString(Text, *(FPaths::ProjectContentDir()/TEXT("TorontoData")/(Name+TEXT(".json")))) ||
        !FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(Text), Root)) {
        UE_LOG(LogTemp, Error, TEXT("Missing or invalid TorontoData/%s.json. Run Tools/prepare_data.py."), *Name);
    }
    return Root;
}
FVector Point(const TArray<J>& XY, double Z=0) {
    return FVector(XY[0]->AsNumber()*100., XY[1]->AsNumber()*100., Z);
}
struct FSurface {
    TArray<FVector> V, N;
    TArray<FVector2D> UV;
    TArray<int32> I;
    // Build face normals and metre-based UVs in the same x-east/y-south coordinates
    // as the source streets. UE's mesh winding uses clockwise front faces.
    void Tri(FVector A, FVector B, FVector C, bool ForceUp=false) {
        FVector Normal = FVector::CrossProduct(C-A,B-A).GetSafeNormal();
        if (Normal.IsNearlyZero()) return;
        if (ForceUp && Normal.Z<0) { Swap(B,C); Normal=-Normal; }
        int32 Start=V.Num();
        for (FVector P : {A,B,C}) {
            V.Add(P); N.Add(Normal);
            UV.Add(FMath::Abs(Normal.Z)>.7 ? FVector2D(P.X/200.,P.Y/200.) :
                FVector2D((FMath::Abs(Normal.X)>FMath::Abs(Normal.Y)?P.Y:P.X)/200.,-P.Z/200.));
        }
        I.Append({Start,Start+1,Start+2});
    }
    void Quad(FVector A,FVector B,FVector C,FVector D,bool Up=false) { Tri(A,B,C,Up); Tri(A,C,D,Up); }
    UProceduralMeshComponent* Spawn(UWorld* World, UMaterialInterface* M, bool Collision, const FString& Label) {
        if (I.IsEmpty()) return nullptr;
        AActor* Actor=World->SpawnActor<AActor>();
        auto* Mesh=NewObject<UProceduralMeshComponent>(Actor);
        Actor->SetRootComponent(Mesh);
        Mesh->SetMobility(EComponentMobility::Static);
        Mesh->bUseAsyncCooking=false;
        Mesh->bUseComplexAsSimpleCollision=true;
        Mesh->RegisterComponent();
        TArray<FLinearColor> Colors;
        TArray<FProcMeshTangent> Tangents;
        Tangents.Reserve(N.Num());
        for(const FVector& Normal : N) {
            FVector T = FVector::CrossProduct(FVector::UpVector,Normal).GetSafeNormal();
            if(T.IsNearlyZero()) T=FVector::ForwardVector;
            Tangents.Add(FProcMeshTangent(T,false));
        }
        Mesh->CreateMeshSection_LinearColor(0,V,I,N,UV,Colors,Tangents,Collision);
        Mesh->SetMaterial(0,M);
        Mesh->SetCollisionEnabled(Collision ? ECollisionEnabled::QueryAndPhysics : ECollisionEnabled::NoCollision);
        if (Collision) Mesh->SetCollisionProfileName(TEXT("BlockAll"));
        Actor->Tags.Add(FName(*Label));
        return Mesh;
    }
};
void Strip(FSurface& S, FVector A, FVector B, float Width, float Height) {
    FVector D=(B-A).GetSafeNormal2D();
    if (D.IsNearlyZero()) return;
    FVector Offset(-D.Y,D.X,0); Offset*=Width*.5;
    A.Z=B.Z=Height;
    S.Quad(A+Offset,B+Offset,B-Offset,A-Offset,true);
}
}

ANorthboundWalker::ANorthboundWalker() {
    GetCapsuleComponent()->InitCapsuleSize(34,90);
    Camera=CreateDefaultSubobject<UCameraComponent>(TEXT("EyeCamera"));
    Camera->SetupAttachment(GetCapsuleComponent());
    Camera->SetRelativeLocation(FVector(0,0,66));
    Camera->bUsePawnControlRotation=true;
    Camera->SetFieldOfView(85);
    GetCharacterMovement()->MaxWalkSpeed=145;
    GetCharacterMovement()->JumpZVelocity=350;
    bUseControllerRotationYaw=true;
}
void ANorthboundWalker::Forward(float V) { if(Controller) AddMovementInput(FRotationMatrix(FRotator(0,Controller->GetControlRotation().Yaw,0)).GetUnitAxis(EAxis::X),V); }
void ANorthboundWalker::Right(float V) { if(Controller) AddMovementInput(FRotationMatrix(FRotator(0,Controller->GetControlRotation().Yaw,0)).GetUnitAxis(EAxis::Y),V); }
void ANorthboundWalker::Interact() { if(auto* M=GetWorld()->GetAuthGameMode<ANorthboundMode>()) M->Interact(this); }
void ANorthboundWalker::SetupPlayerInputComponent(UInputComponent* I) {
    Super::SetupPlayerInputComponent(I);
    I->BindAxis(TEXT("Forward"),this,&ANorthboundWalker::Forward);
    I->BindAxis(TEXT("Right"),this,&ANorthboundWalker::Right);
    I->BindAxis(TEXT("Turn"),this,&ANorthboundWalker::AddControllerYawInput);
    I->BindAxis(TEXT("Look"),this,&ANorthboundWalker::AddControllerPitchInput);
    I->BindAction(TEXT("EnterExit"),IE_Pressed,this,&ANorthboundWalker::Interact);
    I->BindAction(TEXT("Jump"),IE_Pressed,this,&ANorthboundWalker::Jump);
}
ANorthboundMode::ANorthboundMode() {
    DefaultPawnClass=ANorthboundWalker::StaticClass();
    PrimaryActorTick.bCanEverTick=true;
    PrimaryActorTick.TickInterval=.25f;
}
UMaterialInterface* ANorthboundMode::Mat(const FString& Name) {
    if(auto* Found=Materials.Find(Name)) return *Found;
    FString Path=TEXT("/Game/NorthboundAssets/Materials/M_")+Name+TEXT(".M_")+Name;
    auto* M=LoadObject<UMaterialInterface>(nullptr,*Path);
    if(!M) M=UMaterial::GetDefaultMaterial(MD_Surface);
    Materials.Add(Name,M);
    return M;
}
void ANorthboundMode::Box(const FVector& Center, const FVector& Size, const FString& Material, bool Collision) {
    auto* A=GetWorld()->SpawnActor<AStaticMeshActor>(Center,FRotator::ZeroRotator);
    auto* C=A->GetStaticMeshComponent();
    C->SetMobility(EComponentMobility::Movable);
    C->SetStaticMesh(LoadObject<UStaticMesh>(nullptr,TEXT("/Engine/BasicShapes/Cube.Cube")));
    C->SetWorldScale3D(Size/100.);
    C->SetMaterial(0,Mat(Material));
    C->SetCollisionEnabled(Collision?ECollisionEnabled::QueryAndPhysics:ECollisionEnabled::NoCollision);
    if(Collision) C->SetCollisionProfileName(TEXT("BlockAll"));
}
bool ANorthboundMode::Prop(const FString& Name,FVector Base,FVector Size,float Yaw,bool Collision) {
    UStaticMesh* Mesh=nullptr;
    if(auto* Found=Props.Find(Name)) Mesh=*Found;
    else {
        auto Path=TEXT("/Game/NorthboundAssets/Props/")+Name+TEXT(".")+Name;
        Mesh=LoadObject<UStaticMesh>(nullptr,*Path);
        Props.Add(Name,Mesh);
    }
    if(!Mesh) return false;
    FVector Bounds=Mesh->GetBounds().BoxExtent*2.;
    if(Bounds.GetMin()<.01) return false;
    FVector Scale=Size/Bounds;
    FVector Center=Mesh->GetBounds().Origin*Scale;
    FRotator Rotation(0,Yaw,0);
    FVector Location=Base+FVector(0,0,Size.Z/2.)-Rotation.RotateVector(Center);
    auto* Actor=GetWorld()->SpawnActor<AStaticMeshActor>(Location,Rotation);
    auto* C=Actor->GetStaticMeshComponent();
    C->SetMobility(EComponentMobility::Movable);
    C->SetStaticMesh(Mesh); C->SetWorldScale3D(Scale);
    // Props use the source layout's collision footprint instead of artist mesh collision.
    C->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    if(Collision) {
        auto* Block=GetWorld()->SpawnActor<AActor>(Base+FVector(0,0,Size.Z/2.),Rotation);
        auto* Collider=NewObject<UBoxComponent>(Block);
        Block->SetRootComponent(Collider); Collider->SetBoxExtent(Size/2.);
        Collider->SetCollisionProfileName(TEXT("BlockAll")); Collider->RegisterComponent();
        Block->SetActorLocationAndRotation(Base+FVector(0,0,Size.Z/2.),Rotation);
    }
    return true;
}
void ANorthboundMode::Citizen(const FString& Variant,FVector Feet,float Yaw) {
    if(!AssetCatalog || !AssetCatalog->HasField(Variant)) return;
    auto Entry=AssetCatalog->GetObjectField(Variant);
    auto* Mesh=LoadObject<USkeletalMesh>(nullptr,*Entry->GetStringField(TEXT("mesh")));
    if(!Mesh) return;
    auto* Actor=GetWorld()->SpawnActor<ASkeletalMeshActor>(Feet,FRotator(0,Yaw,0));
    auto* C=Actor->GetSkeletalMeshComponent();
    C->SetSkeletalMeshAsset(Mesh);
    C->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    const auto Bounds=Mesh->GetBounds();
    const double Scale=175./FMath::Max(1.,Bounds.BoxExtent.Z*2.);
    C->SetWorldScale3D(FVector(Scale));
    Actor->SetActorLocation(Feet-FVector(0,0,(Bounds.Origin.Z-Bounds.BoxExtent.Z)*Scale));
    for(const auto& Anim:Entry->GetArrayField(TEXT("animations"))) {
        FString Path=Anim->AsString();
        if(Path.Contains(TEXT("idle"),ESearchCase::IgnoreCase)) {
            if(auto* Sequence=LoadObject<UAnimSequence>(nullptr,*Path)) C->PlayAnimation(Sequence,true);
            break;
        }
    }
}
void ANorthboundMode::Sign(FVector P,const FString& Text,float Size) {
    auto* A=GetWorld()->SpawnActor<ATextRenderActor>(P,FRotator(0,180,0));
    auto* C=A->GetTextRender();
    C->SetText(FText::FromString(Text)); C->SetWorldSize(Size);
    C->SetHorizontalAlignment(EHorizTextAligment::EHTA_Center);
    C->SetTextRenderColor(FColor::White);
}

void ANorthboundMode::BeginPlay() {
    Super::BeginPlay();
    AreaId=TEXT("bloor-yonge");
    FParse::Value(FCommandLine::Get(),TEXT("NorthboundArea="),AreaId);
    Layouts=ReadData(TEXT("layouts"));
    AssetCatalog=ReadData(TEXT("asset_catalog"));
    if(!LoadArea() && GEngine) GEngine->AddOnScreenDebugMessage(-1,30,FColor::Red,TEXT("Toronto pilot data unavailable. See README."));
}
bool ANorthboundMode::LoadArea() {
    auto Manifest=ReadData(TEXT("manifest"));
    if(!Manifest) return false;
    bool bValid=false;
    for(const auto& A:Manifest->GetArrayField(TEXT("areas"))) if(A->AsObject()->GetStringField(TEXT("id"))==AreaId) bValid=true;
    if(!bValid) return false;
    auto Data=ReadData(AreaId); if(!Data) return false;
    const double Unit=Data->GetNumberField(TEXT("unit"))*100.;
    const auto& V=Data->GetArrayField(TEXT("vertices"));
    const auto& I=Data->GetArrayField(TEXT("indices"));
    TArray<FVector> Vertices; Vertices.Reserve(V.Num()/3);
    for(int32 K=0;K<V.Num();K+=3) Vertices.Add(FVector(V[K]->AsNumber()*Unit,V[K+2]->AsNumber()*Unit,V[K+1]->AsNumber()*Unit));
    // Quantized source vertices (east, up, south) are converted to UE centimetres (east, south, up).
    // Preserve every source triangle; batch by 100 m cells and surface category.
    TMap<FString,FSurface> Batches;
    for(const auto& B:Data->GetArrayField(TEXT("buildings"))) {
        const auto& R=B->AsArray();
        const double H=R[1]->AsNumber();
        FString Cell=FString::Printf(TEXT("%d_%d"),FMath::FloorToInt(R[3]->AsNumber()/100.),FMath::FloorToInt(R[4]->AsNumber()/100.));
        int32 Start=R[5]->AsNumber()*3,End=Start+R[6]->AsNumber()*3;
        for(int32 K=Start;K<End;K+=3) {
            FVector A=Vertices[I[K]->AsNumber()], Bv=Vertices[I[K+1]->AsNumber()], C=Vertices[I[K+2]->AsNumber()];
            FVector N=FVector::CrossProduct(C-A,Bv-A).GetSafeNormal();
            FString Surface=FMath::Abs(N.Z)>.65?TEXT("Roof"):(H>35?TEXT("Concrete"):TEXT("Brick"));
            Batches.FindOrAdd(Surface+TEXT("|")+Cell).Tri(A,Bv,C);
        }
    }
    for(auto& Pair:Batches) {
        FString Key,Cell; Pair.Key.Split(TEXT("|"),&Key,&Cell);
        Pair.Value.Spawn(GetWorld(),Mat(Key),true,Pair.Key);
    }
    double Radius=Data->GetNumberField(TEXT("radius"))*100.+10000;
    FSurface Ground; Ground.Quad(FVector(-Radius,-Radius,-5),FVector(-Radius,Radius,-5),FVector(Radius,Radius,-5),FVector(Radius,-Radius,-5),true);
    Ground.Spawn(GetWorld(),Mat(TEXT("Pavement")),true,TEXT("Ground"));
    FSurface Roads, Kerbs;
    TSet<FString> NamedRoads;
    for(const auto& R:Data->GetArrayField(TEXT("roads"))) {
        auto Road=R->AsObject();
        const auto& Points=Road->GetArrayField(TEXT("points"));
        double Width=Road->GetNumberField(TEXT("width"))*100.;
        FString Name=Road->GetStringField(TEXT("name"));
        if(Width>=900 && !Name.IsEmpty() && !NamedRoads.Contains(Name)) {
            NamedRoads.Add(Name);
            Sign(Point(Points[Points.Num()/2]->AsArray(),260),Name,36);
        }
        for(int32 K=1;K<Points.Num();++K) {
            FVector A=Point(Points[K-1]->AsArray()), B=Point(Points[K]->AsArray());
            Strip(Kerbs,A,B,Width+300,1);
            Strip(Roads,A,B,Width,3);
        }
    }
    Kerbs.Spawn(GetWorld(),Mat(TEXT("Pavement")),false,TEXT("Street verge"));
    Roads.Spawn(GetWorld(),Mat(TEXT("Asphalt")),false,TEXT("Centreline roads"));
    auto Nav=Data->GetObjectField(TEXT("navigation"));
    const auto& Nodes=Nav->GetArrayField(TEXT("nodes"));
    FVector Spawn(0,0,105);
    if(!Nodes.IsEmpty()) Spawn=Point(Nodes[0]->AsArray(),105);
    else {
        const auto& RoadsArray=Data->GetArrayField(TEXT("roads"));
        if(!RoadsArray.IsEmpty()) Spawn=Point(RoadsArray[0]->AsObject()->GetArrayField(TEXT("points"))[0]->AsArray(),105);
    }
    for(const auto& D:Nav->GetArrayField(TEXT("doors"))) {
        auto Obj=D->AsObject();
        FString Kind=Obj->GetStringField(TEXT("kind"));
        if(Kind==TEXT("gateway")) continue;
        FDoor Door;
        Door.Label=Obj->GetStringField(TEXT("label"));
        Door.Place=Obj->GetStringField(TEXT("place"));
        Door.Building=Obj->GetIntegerField(TEXT("building"));
        Door.Street=Point(Nodes[Obj->GetIntegerField(TEXT("node"))]->AsArray(),100);
        // Fictional room module is isolated from the outdoor city; same-door return is preserved.
        Door.Room=FVector(0,Radius+15000+Doors.Num()*4000,100);
        Sign(Door.Street+FVector(0,0,130),Door.Label+TEXT(" [E]"));
        BuildRoom(Door,Kind,Doors.Num());
        Doors.Add(Door);
        if(Doors.Num()==1) Spawn=Door.Street+FVector(0,0,5);
    }
    // Tree points from municipal data; bundled Blender tree geometry when imported.
    int32 TreeNum=0;
    for(const auto& T:Data->GetArrayField(TEXT("trees"))) {
        FVector XY=Point(T->AsArray());
        if(++TreeNum>600) break;
        Prop(TEXT("detail_tree"),XY,FVector(380,380,650),TreeNum*37%360,false);
    }
    // Place a few fictional residents on validated sidewalk nodes, not identified real people.
    const TArray<FString> Variants={TEXT("human_male_dark"),TEXT("human_female_light"),TEXT("human_male_light"),TEXT("human_female_dark")};
    for(int32 K=0;K<Variants.Num() && K*13+10<Nodes.Num();++K)
        Citizen(Variants[K],Point(Nodes[K*13+10]->AsArray()),37*K);
    if(auto* PC=GetWorld()->GetFirstPlayerController()) {
        if(auto* P=PC->GetPawn()) {
            if(!P->TeleportTo(Spawn,FRotator::ZeroRotator)) {
                for(const auto& N:Nodes) if(P->TeleportTo(Point(N->AsArray(),110),FRotator::ZeroRotator)) break;
            }
        }
        PC->SetInputMode(FInputModeGameOnly());
    }
    UE_LOG(LogTemp,Display,TEXT("Northbound loaded %s with %d municipal buildings, %d simulated doors"),*AreaId,Data->GetArrayField(TEXT("buildings")).Num(),Doors.Num());
    return true;
}

void ANorthboundMode::BuildRoom(const FDoor& Door,const FString& Kind,int32 Index) {
    if(!Layouts) return;
    FString Key=Kind==TEXT("home")?(Door.Place==TEXT("listing-room")?TEXT("room"):TEXT("apartment")):Kind;
    if(!Layouts->HasField(Key)) Key=TEXT("room");
    auto L=Layouts->GetObjectField(Key);
    double W=L->GetNumberField(TEXT("width"))*100, D=L->GetNumberField(TEXT("depth"))*100;
    auto Offset=Door.Room-FVector(0,(D/2.)-100,100);
    FString Floor=Kind==TEXT("office")?TEXT("Carpet"):TEXT("Wood");
    Box(Offset+FVector(0,0,-10),FVector(W,D,20),Floor);
    Box(Offset+FVector(0,0,300),FVector(W,D,20),TEXT("Plaster"));
    Box(Offset+FVector(0,D/2,145),FVector(200,18,290),TEXT("WhiteLaminate"));
    for(const auto& Wall:L->GetArrayField(TEXT("walls"))) {
        auto R=Wall->AsObject();
        Box(Offset+FVector(R->GetNumberField(TEXT("x"))*100,R->GetNumberField(TEXT("z"))*100,145),
            FVector(R->GetNumberField(TEXT("width"))*100,R->GetNumberField(TEXT("depth"))*100,290),TEXT("Plaster"));
    }
    for(const auto& O:L->GetArrayField(TEXT("objects"))) {
        auto R=O->AsObject(); FString K=R->GetStringField(TEXT("kind"));
        FVector Base=Offset+FVector(R->GetNumberField(TEXT("x"))*100,R->GetNumberField(TEXT("z"))*100,0);
        double Height=K==TEXT("wardrobe")?210:K==TEXT("plant")?130:K==TEXT("bed")?65:K==TEXT("chair")?95:K==TEXT("shower")?210:85;
        FVector Size(R->GetNumberField(TEXT("width"))*100,R->GetNumberField(TEXT("depth"))*100,Height);
        bool Office=Kind==TEXT("office") && (K==TEXT("desk")||K==TEXT("table")||K==TEXT("chair")||K==TEXT("wardrobe")||K==TEXT("counter")||K==TEXT("plant"));
        FString Asset=Office?TEXT("furn_office_")+K:TEXT("furn_")+K;
        if(K==TEXT("stove")||K==TEXT("sink")||(!Office&&K==TEXT("table"))) Asset=TEXT("detail_")+K;
        if(Kind==TEXT("home") && K==TEXT("sofa")) Asset=TEXT("sofa_02");
        if(Kind==TEXT("home") && K==TEXT("chair")) Asset=TEXT("dining_chair_02");
        double Angle=0; R->TryGetNumberField(TEXT("rotation"),Angle);
        if(!Prop(Asset,Base,Size,FMath::RadiansToDegrees(-Angle),true))
            Box(Base+FVector(0,0,Height/2),Size,Office?TEXT("WhiteLaminate"):TEXT("Plaster"));
    }
    // Rectangular luminaires and stationary point lights. Interior fit-outs are fictional.
    for(double X:{-W*.25,W*.25}) for(double Y:{-D*.25,D*.25}) {
        Box(Offset+FVector(X,Y,282),FVector(120,60,8),TEXT("WhiteLaminate"),false);
        auto* LightActor=GetWorld()->SpawnActor<AActor>();
        auto* Light=NewObject<UPointLightComponent>(LightActor);
        LightActor->SetRootComponent(Light); Light->SetIntensity(5000);
        Light->SetAttenuationRadius(1200); Light->RegisterComponent();
        LightActor->SetActorLocation(Offset+FVector(X,Y,265));
    }
    if(Kind==TEXT("office")) Citizen(TEXT("human_female_dark"),Offset+FVector(-580,-300,0),90);
    Sign(Door.Room+FVector(0,0,100),TEXT("Exit [E]"),20);
}
void ANorthboundMode::Interact(ANorthboundWalker* Player) {
    if(Inside!=INDEX_NONE) {
        if(FVector::Dist2D(Player->GetActorLocation(),Doors[Inside].Room)>180) return;
        if(Player->TeleportTo(Doors[Inside].Street,Player->GetActorRotation())) Inside=INDEX_NONE;
        return;
    }
    int32 Closest=INDEX_NONE; double Dist=180;
    for(int32 K=0;K<Doors.Num();++K) {
        double D=FVector::Dist2D(Player->GetActorLocation(),Doors[K].Street);
        if(D<Dist) { Dist=D; Closest=K; }
    }
    if(Closest!=INDEX_NONE && Player->TeleportTo(Doors[Closest].Room,FRotator(0,-90,0))) Inside=Closest;
}
void ANorthboundMode::Tick(float Delta) {
    Super::Tick(Delta);
    auto* P=UGameplayStatics::GetPlayerPawn(GetWorld(),0);
    if(!GEngine||!P) return;
    FString Prompt=TEXT("WASD / mouse  |  Toronto geographic visual pilot");
    if(Inside!=INDEX_NONE && FVector::Dist2D(P->GetActorLocation(),Doors[Inside].Room)<=180) Prompt=TEXT("E — return to the same street entrance");
    else if(Inside==INDEX_NONE) for(const auto& Door:Doors) if(FVector::Dist2D(P->GetActorLocation(),Door.Street)<180) { Prompt=TEXT("E — enter ")+Door.Label; break; }
    GEngine->AddOnScreenDebugMessage(8573,.4,FColor::White,Prompt);
}
