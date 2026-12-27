// swift-tools-version:5.9
import PackageDescription

// Arayüzden ve Apple çerçevelerinden bağımsız çekirdek. Linux'ta da derlenip test edilir.
let package = Package(
    name: "TrackCore",
    platforms: [.iOS(.v17), .macOS(.v14)],
    products: [
        .library(name: "TrackCore", targets: ["TrackModels", "TrackAnalysis", "TrackPlayback", "TrackStore"])
    ],
    targets: [
        .systemLibrary(name: "CSQLite"),
        .target(name: "TrackModels"),
        .target(name: "TrackAnalysis", dependencies: ["TrackModels"]),
        .target(name: "TrackPlayback", dependencies: ["TrackModels"]),
        .target(name: "TrackStore", dependencies: [
            "TrackModels", "TrackAnalysis",
            .target(name: "CSQLite", condition: .when(platforms: [.linux]))
        ]),
        .testTarget(name: "TrackCoreTests", dependencies: ["TrackModels", "TrackAnalysis", "TrackPlayback", "TrackStore"])
    ]
)
