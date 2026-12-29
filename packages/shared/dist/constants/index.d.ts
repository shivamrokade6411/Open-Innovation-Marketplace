export declare const ROLES: readonly ["admin", "company", "innovator"];
export declare const CHALLENGE_STATUSES: readonly ["draft", "active", "review", "completed", "cancelled"];
export declare const SUBMISSION_STATUSES: readonly ["submitted", "underReview", "shortlisted", "winner", "rejected"];
export declare const NOTIFICATION_PRIORITIES: readonly ["low", "medium", "high"];
export declare const PARTICIPATION_TYPES: readonly ["individual", "team", "both"];
export declare const TECHNICAL_CATEGORIES: readonly [{
    readonly value: "fullstack";
    readonly label: "Full-Stack Development";
}, {
    readonly value: "ai-ml";
    readonly label: "Artificial Intelligence / Machine Learning";
}, {
    readonly value: "cybersecurity";
    readonly label: "Cybersecurity";
}, {
    readonly value: "data-science";
    readonly label: "Data Science";
}, {
    readonly value: "cloud-devops";
    readonly label: "Cloud / DevOps";
}, {
    readonly value: "mobile";
    readonly label: "Mobile Development";
}, {
    readonly value: "iot-embedded";
    readonly label: "IoT / Embedded Systems";
}, {
    readonly value: "other";
    readonly label: "Other";
}];
export declare const DEFAULT_EVALUATION_RUBRIC: readonly [{
    readonly key: "problemUnderstanding";
    readonly name: "Problem Understanding";
    readonly weight: 20;
}, {
    readonly key: "technicalImplementation";
    readonly name: "Technical Implementation";
    readonly weight: 25;
}, {
    readonly key: "innovation";
    readonly name: "Innovation";
    readonly weight: 20;
}, {
    readonly key: "usabilityAndTesting";
    readonly name: "Usability and Testing";
    readonly weight: 15;
}, {
    readonly key: "documentationAndDemo";
    readonly name: "Documentation and Demo";
    readonly weight: 20;
}];
export declare const DEFAULT_PAGE_SIZE = 12;
export declare const CHALLENGE_CACHE_TTL_SECONDS = 300;
export declare const LEADERBOARD_CACHE_TTL_SECONDS = 60;
export declare const PROFILE_CACHE_TTL_SECONDS = 600;
//# sourceMappingURL=index.d.ts.map