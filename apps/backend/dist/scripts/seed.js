"use strict";
/*
 * Purpose: Database seeding script for sample development data.
 * Author: Antigravity
 * Date: 2026-06-29
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = __importDefault(require("mongoose"));
const dotenv_1 = __importDefault(require("dotenv"));
const path_1 = __importDefault(require("path"));
// Load environment variables
dotenv_1.default.config({ path: path_1.default.resolve(__dirname, '../../.env') });
dotenv_1.default.config({ path: path_1.default.resolve(__dirname, '../../../../.env') });
const User_model_1 = require("../models/User.model");
const Company_model_1 = require("../models/Company.model");
const Challenge_model_1 = require("../models/Challenge.model");
const Submission_model_1 = require("../models/Submission.model");
const InnovatorProfile_model_1 = require("../models/InnovatorProfile.model");
const BlogPost_model_1 = require("../models/BlogPost.model");
const database_1 = require("../config/database");
const companiesData = [
    {
        name: 'TechCorp Solutions',
        email: 'contact@techcorp.com',
        passwordHash: 'Company@123',
        role: 'company',
        companyName: 'TechCorp Solutions',
        slug: 'techcorp-solutions',
        description: 'Empowering enterprise digital transformation through scalable AI agent networks and robust cloud integrations.',
        industry: 'Enterprise Software',
        size: 'enterprise',
        location: 'San Francisco, CA',
        website: 'https://techcorp.solutions'
    },
    {
        name: 'EcoSphere Tech',
        email: 'hello@ecosphere.dev',
        passwordHash: 'Company@123',
        role: 'company',
        companyName: 'EcoSphere Tech',
        slug: 'ecosphere-tech',
        description: 'Pioneering the future of clean, sustainable energy tracking systems, carbon capture platforms, and IoT micro-grid optimizations.',
        industry: 'Cleantech',
        size: 'medium',
        location: 'Berlin, Germany',
        website: 'https://ecosphere.dev'
    },
    {
        name: 'BioSynthetix Labs',
        email: 'research@biosynthetix.com',
        passwordHash: 'Company@123',
        role: 'company',
        companyName: 'BioSynthetix Labs',
        slug: 'biosynthetix-labs',
        description: 'Accelerating computational drug discovery, gene therapy sequencing, and synthetic biology pipelines through advanced machine learning models.',
        industry: 'Biotechnology',
        size: 'startup',
        location: 'Boston, MA',
        website: 'https://biosynthetix.io'
    },
    {
        name: 'Apex Autonomous',
        email: 'drives@apex.auto',
        passwordHash: 'Company@123',
        role: 'company',
        companyName: 'Apex Autonomous',
        slug: 'apex-autonomous',
        description: 'Building next-generation simulation modeling environments, high-precision telemetry software, and sensor fusion engines for autonomous vehicle fleets.',
        industry: 'Automotive & Robotics',
        size: 'large',
        location: 'Detroit, MI',
        website: 'https://apex.auto'
    },
    {
        name: 'Quantum Leap Corp',
        email: 'info@quantumleap.ca',
        passwordHash: 'Company@123',
        role: 'company',
        companyName: 'Quantum Leap Corp',
        slug: 'quantum-leap',
        description: 'Providing secure quantum computing cloud access, high-level developer software kits, and post-quantum encryption protocols for financial systems.',
        industry: 'Quantum Computing',
        size: 'startup',
        location: 'Vancouver, Canada',
        website: 'https://quantumleap.ca'
    },
    {
        name: 'CyberShield Security',
        email: 'ops@cybershield.net',
        passwordHash: 'Company@123',
        role: 'company',
        companyName: 'CyberShield Security',
        slug: 'cybershield-security',
        description: 'Protecting global enterprise digital infrastructure through automated threat emulation, API penetration testing, and zero-trust authentication networks.',
        industry: 'Cybersecurity',
        size: 'enterprise',
        location: 'Washington, D.C.',
        website: 'https://cybershield.net'
    },
    {
        name: 'Nova Space Systems',
        email: 'launch@novaspace.co',
        passwordHash: 'Company@123',
        role: 'company',
        companyName: 'Nova Space Systems',
        slug: 'nova-space-systems',
        description: 'Pioneering modular orbital delivery systems, low-earth orbit telecommunication satellite arrays, and robotic docking controls.',
        industry: 'Aerospace',
        size: 'medium',
        location: 'Austin, TX',
        website: 'https://novaspace.co'
    },
    {
        name: 'Fintech Flow',
        email: 'billing@fintechflow.uk',
        passwordHash: 'Company@123',
        role: 'company',
        companyName: 'Fintech Flow',
        slug: 'fintech-flow',
        description: 'Empowering next-gen payment gateways, localized banking API middleware, decentralized ledger accounting, and real-time fraud prevention systems.',
        industry: 'FinTech',
        size: 'large',
        location: 'London, UK',
        website: 'https://fintechflow.uk'
    }
];
const innovatorsData = [
    { name: 'Alice Dev', email: 'alice@innovate.dev', passwordHash: 'Innovator@123', skills: ['React', 'TypeScript', 'Node.js', 'Next.js'] },
    { name: 'Bob Smith', email: 'bob@innovate.dev', passwordHash: 'Innovator@123', skills: ['Python', 'TensorFlow', 'PyTorch', 'FastAPI'] },
    { name: 'Charlie Kim', email: 'charlie@innovate.dev', passwordHash: 'Innovator@123', skills: ['Solidity', 'Go', 'Rust', 'Web3.js'] },
    { name: 'David Lee', email: 'david@innovate.dev', passwordHash: 'Innovator@123', skills: ['Flutter', 'Swift', 'Kotlin', 'Firebase'] },
    { name: 'Emma Watson', email: 'emma@innovate.dev', passwordHash: 'Innovator@123', skills: ['UI/UX', 'Figma', 'CSS', 'Tailwind'] },
    {
        name: 'Shivam Rokade',
        email: 'shivam@innovate.dev',
        passwordHash: 'Innovator@123',
        bio: 'Product-minded full-stack developer building SaaS experiences, AI-powered workflows, and user-centered digital products.',
        skills: ['React', 'Next.js', 'TypeScript', 'Node.js', 'MongoDB', 'Tailwind CSS'],
        portfolioLinks: ['https://github.com/shivamrokade6411']
    }
];
async function seed() {
    if (process.env.NODE_ENV === 'production' && process.env.ALLOW_DESTRUCTIVE_SEED !== 'true') {
        throw new Error('Refusing to run destructive seed script in production without ALLOW_DESTRUCTIVE_SEED=true');
    }
    try {
        console.log('Connecting to database for seeding...');
        await (0, database_1.connectDatabase)();
        // 1. Clear existing collections
        console.log('Clearing existing collections...');
        await User_model_1.User.deleteMany({});
        await Company_model_1.Company.deleteMany({});
        await Challenge_model_1.Challenge.deleteMany({});
        await Submission_model_1.Submission.deleteMany({});
        await InnovatorProfile_model_1.InnovatorProfile.deleteMany({});
        await BlogPost_model_1.BlogPost.deleteMany({});
        // 2. Create Admin User
        console.log('Seeding admin user...');
        await User_model_1.User.create({
            name: 'OIM Admin',
            email: 'admin@oim.dev',
            passwordHash: 'Admin@123',
            role: 'admin',
            isVerified: true,
            isActive: true
        });
        // 3. Create Companies (User + Company profile)
        console.log('Seeding companies...');
        const seededCompanies = [];
        for (const c of companiesData) {
            const user = await User_model_1.User.create({
                name: c.name,
                email: c.email,
                passwordHash: c.passwordHash,
                role: c.role,
                isVerified: true,
                isActive: true
            });
            const companyProfile = await Company_model_1.Company.create({
                userId: user._id.toString(),
                companyName: c.companyName,
                slug: c.slug,
                description: c.description,
                industry: c.industry,
                size: c.size,
                location: c.location,
                website: c.website,
                verificationStatus: 'verified',
                totalChallenges: 0,
                totalHires: 0,
                rating: 4.8,
                socialLinks: {
                    twitter: `https://twitter.com/${c.slug}`,
                    linkedin: `https://linkedin.com/company/${c.slug}`,
                    github: `https://github.com/${c.slug}`
                }
            });
            seededCompanies.push(companyProfile);
        }
        // 4. Create Innovators
        console.log('Seeding innovators...');
        const seededInnovators = [];
        for (const inn of innovatorsData) {
            const user = await User_model_1.User.create({
                name: inn.name,
                email: inn.email,
                passwordHash: inn.passwordHash,
                role: 'innovator',
                isVerified: true,
                isActive: true
            });
            await InnovatorProfile_model_1.InnovatorProfile.create({
                userId: user._id.toString(),
                bio: inn.bio || `${inn.name} is a passionate innovator.`,
                skills: inn.skills,
                portfolioLinks: inn.portfolioLinks || [`https://github.com/${inn.name.toLowerCase().replace(' ', '')}`],
                totalWins: 0
            });
            seededInnovators.push(user);
        }
        // 5. Create 10 challenges (mix of active and completed)
        console.log('Seeding challenges...');
        const challenges = [];
        const techStacks = [
            ['React', 'Node.js', 'MongoDB'],
            ['Python', 'TensorFlow', 'Docker'],
            ['Solidity', 'Ethereum', 'Next.js'],
            ['Flutter', 'Firebase', 'Dart'],
            ['Next.js', 'TailwindCSS', 'TypeScript'],
            ['Kubernetes', 'AWS', 'Terraform'],
            ['Rust', 'Wasm', 'Web3'],
            ['Figma', 'HTML', 'Tailwind'],
            ['FastAPI', 'PostgreSQL', 'Redis'],
            ['Node.js', 'Express', 'Socket.io']
        ];
        const categories = ['web', 'ai', 'blockchain', 'mobile', 'web', 'cloud', 'blockchain', 'design', 'other', 'web'];
        for (let i = 1; i <= 10; i++) {
            const company = seededCompanies[i % seededCompanies.length];
            const isCompleted = i > 7; // 3 completed challenges, 7 active
            const startDate = new Date();
            startDate.setDate(startDate.getDate() - (isCompleted ? 30 : 5));
            const deadline = new Date();
            deadline.setDate(deadline.getDate() + (isCompleted ? -10 : 25));
            const challenge = await Challenge_model_1.Challenge.create({
                companyId: company._id.toString(),
                title: `Challenge ${i}: ${isCompleted ? 'Historical' : 'Innovative'} Project`,
                description: `This is a comprehensive description for challenge ${i}. Candidates should build a fully functional prototype resolving issue ${i}.`,
                problemStatement: `Design a system to streamline process ${i} with modern tooling and high availability.`,
                techStack: techStacks[i - 1],
                category: categories[i - 1],
                difficulty: (i % 3 === 0 ? 'hard' : i % 2 === 0 ? 'medium' : 'easy'),
                prizes: {
                    first: 5000 * i,
                    second: 2000 * i,
                    third: 1000 * i,
                    total: 8000 * i
                },
                startDate,
                deadline,
                status: isCompleted ? 'completed' : 'active',
                tags: [categories[i - 1].toUpperCase(), 'INNOVATION'],
                requirements: ['GitHub repository', 'Deployed URL', 'Short demo video'],
                maxParticipants: 50 + (i * 10),
                currentParticipants: 5 + i,
                views: 100 * i,
                isRemote: i % 2 === 0,
                attachments: [],
                aiSummary: `Build an advanced solution for ${categories[i - 1]} using ${techStacks[i - 1].join(', ')}.`
            });
            challenges.push(challenge);
            // Update company challenge count
            await Company_model_1.Company.findByIdAndUpdate(company._id, { $inc: { totalChallenges: 1 } });
        }
        // 6. Create sample submissions
        console.log('Seeding submissions...');
        for (let i = 0; i < 5; i++) {
            const challenge = challenges[i];
            const innovator = seededInnovators[i % seededInnovators.length];
            await Submission_model_1.Submission.create({
                challengeId: challenge._id.toString(),
                userId: innovator._id.toString(),
                title: `Solution for ${challenge.title} by ${innovator.name}`,
                description: `This submission implements a scalable and decoupled architecture to address all requirements of the challenge. Built with clean code practices.`,
                solutionUrl: 'https://oim-sample-solution.vercel.app',
                githubUrl: 'https://github.com/sample/oim-solution',
                videoUrl: 'https://youtube.com/watch?v=sample',
                pdfUrl: 'https://oim-sample.pdf',
                files: [],
                techStack: challenge.techStack,
                status: i === 0 ? 'winner' : i === 1 ? 'shortlisted' : 'submitted',
                score: i === 0 ? 95 : i === 1 ? 88 : 75,
                aiScore: i === 0 ? 92 : i === 1 ? 85 : 70,
                aiFeedback: {
                    summary: 'The code quality is excellent and adheres to safety policies. Decoupled services are robust.',
                    codeQuality: i === 0 ? 9 : 8,
                    innovation: i === 0 ? 10 : 8,
                    plagiarismScore: 5,
                    strengths: ['Highly optimized algorithm', 'Clean component separation'],
                    weaknesses: ['Minimal unit test coverage'],
                    suggestions: ['Add integrations tests for socket channels']
                },
                reviewNotes: i === 0 ? 'Outstanding work!' : undefined,
                rank: i === 0 ? 1 : i === 1 ? 2 : undefined
            });
            await Challenge_model_1.Challenge.findByIdAndUpdate(challenge._id, { $inc: { submissionsCount: 1 } });
        }
        // 7. Seed blog posts
        console.log('Seeding blog posts...');
        const blogPostsData = [
            {
                slug: 'innovation-marketplace-trends',
                title: 'Innovation Marketplace Trends in 2026',
                excerpt: 'Explore the shifting landscape of global developer ecosystems, open innovation challenges, and tokenized incentive models.',
                publishedAt: new Date('2026-07-04T12:00:00Z'),
                author: 'OIM Team',
                category: 'Ecosystem',
                tags: ['Decentralized', 'AI', 'Bounties'],
                content: 'In 2026, the landscape of open innovation is shifting from static corporate hackathons toward continuous, decentralized developers bounty platforms. Traditional organizations are increasingly leveraging open source bounty networks to solve complex cryptography, AI fine-tuning, and hardware integration challenges.\n\nWe are seeing three major trends driving this shift: the rise of specialized AI agent evaluation platforms, micro-bounties for quick bug fixes, and long-term research grants distributed automatically via smart contract escrow accounts.\n\nBy utilizing these modern marketplaces, companies reduce time-to-market by up to 40% while engaging with a global, verified network of technical experts.'
            },
            {
                slug: 'how-to-win-open-source-bounties',
                title: 'How to Win Open Source Bounties: A Practical Guide',
                excerpt: 'Key strategies, collaboration tips, and technical preparation steps to win enterprise innovation challenges.',
                publishedAt: new Date('2026-07-08T15:00:00Z'),
                author: 'OIM Team',
                category: 'Guides',
                tags: ['Development', 'Career', 'Strategy'],
                content: 'Winning open-source bounties requires more than just technical ability. It is about understanding the core objectives of the sponsoring company, maintaining clear communication with maintainers, and structuring your submission so it can be reviewed quickly.\n\nFirst, start by dissecting the requirements. Sponsoring companies look for solutions that integrate seamlessly with their existing architecture. Review their codebase first, align with their style guides, and comment on the challenge page to clarify requirements early.\n\nSecond, collaborate when needed. Many challenges allow teams. Combining strengths—for example, pairing a frontend engineer with a backend developer—significantly increases your chance of scoring higher. Always submit clean code, verify your types, and attach a walkthrough video explaining your architecture.'
            },
            {
                slug: 'ai-powered-code-evaluation',
                title: 'AI-Powered Code Evaluation: The Future of Grading',
                excerpt: 'An inside look at how static and dynamic analysis models are rating complex code submissions at scale.',
                publishedAt: new Date('2026-07-10T10:00:00Z'),
                author: 'OIM Team',
                category: 'Technology',
                tags: ['AI', 'Automation', 'Mongoose'],
                content: 'As the scale of developer platforms grows, manual code evaluation becomes a bottleneck. In 2026, marketplaces are turning to automated AI grading systems to instantly score, benchmark, and review submissions.\n\nThese systems do not just check if a solution runs; they evaluate architectural patterns, check for security vulnerabilities, calculate plagiarism ratings, and measure efficiency. For example, LLM agents analyze code quality, security compliance, and uniqueness scores on a scale of 0 to 100.\n\nThis automation ensures that innovators receive objective feedback within minutes, and allows companies to instantly surface the highest-quality solutions from thousands of entries without spending weeks filtering submissions.'
            }
        ];
        for (const post of blogPostsData) {
            await BlogPost_model_1.BlogPost.create(post);
        }
        console.log('Database seeded successfully!');
    }
    catch (error) {
        console.error('Error seeding database:', error);
    }
    finally {
        await mongoose_1.default.connection.close();
        console.log('Database connection closed.');
    }
}
void seed();
