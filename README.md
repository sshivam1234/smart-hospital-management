# CareBridge Hospital – AWS Multi-Tier Architecture

A full-stack Hospital Management System built using React, Node.js, Express.js, and MySQL, deployed on AWS using a scalable and highly available multi-tier cloud architecture.

## Project Overview

CareBridge Hospital is a learning and demonstration project designed to manage hospital operations such as patient registration, doctor management, appointment requests, medical records, and prescriptions.

The application is deployed on AWS using a custom VPC, public and private subnets, Application Load Balancer, Auto Scaling Group, and Amazon RDS.

## Application Features

- Patient and doctor registration and login using JWT and bcrypt
- Doctor directory
- Patient appointment requests
- Doctor appointment status updates
- Medical record listing
- Prescription creation and listing through APIs
- Admin summary API
- Responsive dashboard UI

## Technology Stack

**Frontend**
- React
- Vite

**Backend**
- Node.js
- Express.js
- REST APIs

**Database**
- MySQL 8+

**Cloud Platform**
- Amazon Web Services (AWS)

## AWS Services Used

| AWS Service | Purpose |
|---|---|
| Amazon VPC | Custom network infrastructure |
| Public and Private Subnets | Network isolation |
| Internet Gateway | Internet connectivity for public subnets |
| NAT Gateway | Outbound internet access for private subnets |
| Amazon EC2 | Application and Bastion servers |
| Application Load Balancer | Distributes incoming application traffic |
| Auto Scaling Group | Automatically replaces terminated instances |
| Launch Template | Defines EC2 launch configuration |
| Amazon RDS MySQL | Managed relational database |
| Amazon EBS | Block storage for EC2 |
| Amazon EFS | Shared file storage |
| Amazon S3 | Object storage and backup bucket |
| Amazon CloudWatch | CPU monitoring and alarms |
| Amazon SNS | Email notifications |
| AWS CloudTrail | AWS account activity logging |
| IAM | Access and permissions management |

## AWS Architecture

The project uses a multi-tier architecture deployed in the AWS Mumbai Region (ap-south-1).

```mermaid
flowchart TB
    U["Internet Users"] --> ALB["Application Load Balancer"]

    subgraph VPC["Enterprise VPC"]
        subgraph PUBLIC["Public Subnets"]
            ALB
            B["Bastion Host"]
            NAT["NAT Gateway"]
        end

        subgraph PRIVATE["Private Application Subnets"]
            EC2A["Application EC2 1"]
            EC2B["Application EC2 2"]
        end

        subgraph DATABASE["Private Database Subnets"]
            RDS[("Amazon RDS MySQL")]
        end

        EFS[("Amazon EFS")]
    end

    ALB --> EC2A
    ALB --> EC2B
    EC2A --> RDS
    EC2B --> RDS
    EC2A --> EFS
    EC2B --> EFS

    EC2A --> S3[("Amazon S3")]
    EC2B --> S3
    EC2A --> CW["CloudWatch"]
    EC2B --> CW
    CW --> SNS["Amazon SNS"]
    CT["AWS CloudTrail"]
</mermaid>
```




### Architecture Flow

1. Users access the application through the internet.
2. Application Load Balancer receives HTTP requests.
3. ALB forwards requests to healthy application EC2 instances.
4. Auto Scaling Group manages application instances.
5. Application servers communicate with Amazon RDS MySQL.
6. EBS and EFS provide storage.
7. S3 provides object storage.
8. CloudWatch monitors CPU utilization.
9. SNS sends email notifications when configured alarm conditions are met.
10. CloudTrail records AWS account activity.

### Network Configuration

- Custom VPC with CIDR `10.0.0.0/16`
- Two public subnets across two Availability Zones
- Two private application subnets across two Availability Zones
- Internet Gateway
- NAT Gateway
- Public and private route tables
- Security Groups and Network ACLs

## Application Deployment

The application is deployed on Amazon EC2 using:

- React frontend
- Node.js and Express.js backend
- Nginx as the web server and reverse proxy
- Amazon RDS MySQL as the database

The Application Load Balancer provides access to the application through its DNS endpoint.

## Auto Scaling and High Availability

- Created a custom AMI containing the configured application.
- Created an EC2 Launch Template.
- Configured an Auto Scaling Group.
- Updated the Launch Template with the latest application AMI.
- Performed an Instance Refresh.
- Tested automatic EC2 replacement by terminating an ASG-managed instance.
- Verified that a replacement instance launched automatically and became healthy in the Target Group.

## Monitoring and Notifications

- Configured a CloudWatch CPU utilization alarm.
- Configured a 70% CPU threshold.
- Created an SNS topic for email notifications.
- Confirmed the SNS email subscription.
- Tested the alarm by temporarily changing its threshold and verified email delivery.
- Restored the original 70% threshold.

## Storage Configuration

- Created and mounted an additional EBS volume.
- Configured Amazon EFS for shared storage.
- Created an S3 bucket with Block Public Access enabled.

## Security Configuration

- Used public and private subnet separation.
- Configured Security Groups for controlled traffic.
- Kept the RDS database private.
- Used IAM roles for EC2 access to AWS services.
- Enabled CloudTrail logging.
- Kept application secrets and environment files outside Git.

## Project Testing

- Verified frontend delivery through Nginx.
- Tested backend health endpoint.
- Verified database connectivity.
- Verified ALB Target Group health checks.
- Tested Auto Scaling automatic instance replacement.
- Verified CloudWatch alarm and SNS email notification.

## Local Development Setup

### Requirements

- Node.js 20+
- MySQL 8+
- npm

### 1. Clone the repository

```bash
git clone <YOUR_GITHUB_REPOSITORY_URL>
cd smart-hospital-management
```

### 2. Create the database

```bash
mysql -u root -p < database/schema.sql
```

### 3. Backend setup

```bash
cd backend
npm install
```

Copy `.env.example` to `.env` and configure your database credentials and a strong random `JWT_SECRET`.

Start the backend:

```bash
npm run dev
```

Backend runs at:

`http://localhost:5000`

Health check:

`http://localhost:5000/api/health`

### 4. Frontend setup

Open another terminal:

```bash
cd frontend
npm install
```

Create `frontend/.env`:

```env
VITE_API_URL=http://localhost:5000
```

Start the frontend:

```bash
npm run dev
```

Open the Vite URL, usually:

`http://localhost:5173`

## Repository Structure

```text
smart-hospital-management/
│
├── backend/
│
├── database/
│   └── schema.sql
│
├── frontend/
│
├── .gitignore
└── README.md
```

## Important Limitations

- This is a learning and demonstration project, not a production-ready healthcare system.
- Use synthetic or demo patient data only.
- Do not enter real patient medical information.
- No medical advice or clinical decision support is provided.
- Production deployment requires additional security controls, audit logging, validation, rate limiting, secure authentication lifecycle, MFA, backups, encryption, privacy controls, and security testing.
- File uploads and S3 application integration, admin management UI, pagination, and detailed doctor/patient workflows are not included in the current application.
- Do not commit `.env` files, database passwords, JWT secrets, private keys, or AWS credentials to GitHub.

## Learning Outcomes

Through this project, I gained practical experience with:

- AWS VPC and networking
- EC2 and Linux server administration
- Application deployment using Nginx
- Application Load Balancer
- Auto Scaling and AMI management
- Amazon RDS MySQL
- EBS and EFS storage
- S3 bucket configuration
- IAM roles and permissions
- CloudWatch monitoring
- SNS email notifications
- CloudTrail logging

## Project Status

**Learning Demo – AWS Deployment and Infrastructure Testing**

Built to demonstrate practical knowledge of full-stack application deployment, AWS networking, cloud infrastructure, monitoring, and automatic instance recovery.
