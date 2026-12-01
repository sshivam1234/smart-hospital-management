# CareBridge Hospital – AWS Multi-Tier Architecture

A full-stack Hospital Management System built using React, Node.js, Express.js, and MySQL, deployed on Amazon Web Services (AWS) using a scalable and highly available multi-tier cloud architecture.

## Project Overview

CareBridge Hospital is a learning and demonstration project designed to manage hospital operations such as patient registration, doctor management, appointment requests, medical records, and prescriptions.

The application is deployed on AWS using a custom Virtual Private Cloud (VPC), public and private subnets, Application Load Balancer, Auto Scaling Group, and Amazon RDS.

The project demonstrates practical cloud infrastructure configuration, application deployment, networking, storage, monitoring, and automatic instance recovery.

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

### Frontend
- React
- Vite

### Backend
- Node.js
- Express.js
- REST APIs

### Database
- MySQL 8+

### Operating System
- Amazon Linux (EC2)

### Web Server
- Nginx

### Cloud Platform
- Amazon Web Services (AWS)

## AWS Architecture

The application uses a multi-tier architecture deployed in the AWS Mumbai Region (`ap-south-1`).

![CareBridge AWS Architecture](screenshots/01-aws-architecture.png)





![CareBridge AWS Architecture](screenshots/aws-architecture.png)



### Architecture Flow

1. Users access the application through the internet.
2. Internet Gateway provides internet connectivity to public resources.
3. Application Load Balancer receives incoming HTTP requests.
4. ALB forwards traffic to healthy application EC2 instances.
5. Auto Scaling Group manages application instances.
6. Application servers communicate with Amazon RDS MySQL.
7. EBS provides block storage and EFS provides shared file storage.
8. Amazon S3 provides object storage.
9. CloudWatch monitors infrastructure metrics.
10. SNS sends email notifications when configured alarm conditions are met.
11. CloudTrail records AWS account activity.

## AWS Services Used

| AWS Service | Purpose |
|---|---|
| Amazon VPC | Custom network infrastructure |
| Public Subnets | Host public-facing resources |
| Private Subnets | Host application resources |
| Internet Gateway | Internet connectivity for public subnets |
| NAT Gateway | Outbound internet access for private subnets |
| Amazon EC2 | Application and Bastion servers |
| Application Load Balancer | Distributes incoming application traffic |
| Auto Scaling Group | Automatically replaces terminated EC2 instances |
| Launch Template | Defines EC2 launch configuration |
| Amazon RDS MySQL | Managed relational database |
| Amazon EBS | Block storage for EC2 |
| Amazon EFS | Shared file storage |
| Amazon S3 | Object storage |
| Amazon CloudWatch | Infrastructure monitoring and alarms |
| Amazon SNS | Email notifications |
| AWS CloudTrail | AWS account activity logging |
| AWS IAM | Identity and access management |

## VPC and Network Configuration

**VPC Details**

- VPC Name: Enterprise-VPC
- CIDR Block: `10.0.0.0/16`
- AWS Region: `ap-south-1` (Mumbai)
- Availability Zones: 2
- Total Subnets: 4

### Subnet Configuration

| Subnet Name | Type | Availability Zone | CIDR |
|---|---|---|---|
| Public-Web-1 | Public | ap-south-1a | 10.0.1.0/24 |
| Private-App-1 | Private | ap-south-1a | 10.0.2.0/24 |
| Public-Web-2 | Public | ap-south-1b | 10.0.4.0/24 |
| Private-App-2 | Private | ap-south-1b | 10.0.5.0/24 |

### Networking Components

- Custom VPC
- Internet Gateway
- NAT Gateway
- Public Route Table
- Private Route Table
- Security Groups
- Network Access Control Lists (NACLs)
- Bastion Host for private EC2 access

## Application Deployment

The application is deployed on Amazon EC2 using:

- React frontend
- Node.js and Express.js backend
- Nginx as the web server and reverse proxy
- Amazon RDS MySQL as the database

The frontend is served through Nginx, while API requests are forwarded to the Node.js backend.

The Application Load Balancer provides access to the application through its DNS endpoint.

## Load Balancing and Auto Scaling

The project uses an Application Load Balancer and Auto Scaling Group to improve application availability and support automatic instance replacement.

### Implementation

- Created a custom AMI containing the configured application.
- Created an EC2 Launch Template.
- Updated Launch Template Version 2 with the latest application AMI.
- Configured an Auto Scaling Group.
- Configured an Application Load Balancer and Target Group.
- Performed an Instance Refresh.
- Verified that new EC2 instances launched using the updated AMI.

### Automatic Recovery Testing

To test Auto Scaling:

1. Identified an EC2 instance managed by the Auto Scaling Group.
2. Terminated the selected ASG-managed instance.
3. Verified that Auto Scaling detected the terminated instance.
4. Confirmed that a replacement EC2 instance launched automatically.
5. Verified instance status checks.
6. Confirmed that the replacement instance became healthy in the Target Group.

**Result:** Automatic EC2 replacement was successfully tested.

## Database Configuration

Amazon RDS for MySQL is used as the managed relational database.

- Database Engine: MySQL
- Database Name: `enterprise_db`
- Database Accessibility: Private
- Port: `3306`
- Database Subnet Group: Configured using existing VPC subnets
- Security Group: Allows MySQL traffic from the application security group

Application-to-database connectivity was tested successfully.

## Storage Configuration

### Amazon EBS
- Created an additional EBS volume.
- Attached the volume to the application EC2 instance.
- Formatted it using XFS.
- Mounted it at `/data`.

### Amazon EFS
- Created an EFS file system.
- Configured NFS access using Security Groups.
- Installed Amazon EFS utilities.
- Mounted EFS at `/mnt/efs` on the original application server.

### Amazon S3
- Created an S3 bucket for application backup and storage.
- Enabled Block Public Access.

## Monitoring and Alerting

### Amazon CloudWatch

- Created a CPU utilization alarm.
- Configured a threshold of 70%.
- Configured a five-minute monitoring period.
- Verified the alarm state.

### Amazon SNS

- Created an SNS topic.
- Configured an email subscription.
- Confirmed the email subscription.
- Tested CloudWatch alarm notifications successfully.
- Restored the original CPU threshold after testing.

**Result:** CloudWatch-to-SNS email notification was successfully verified.

## AWS CloudTrail

- Created a CloudTrail trail.
- Enabled multi-region activity logging.
- Enabled log file validation.
- Configured an Amazon S3 destination for logs.

## Security Configuration

- Used public and private subnet separation.
- Configured Security Groups for controlled network access.
- Kept the RDS database private.
- Used IAM roles for EC2 access to AWS services.
- Configured Bastion Host access to private instances.
- Enabled S3 Block Public Access.
- Enabled CloudTrail logging.
- Kept application secrets and credentials outside GitHub.

## Project Testing and Validation

The following practical tests were performed:

- Verified frontend delivery through Nginx.
- Tested backend health endpoint.
- Verified database connectivity.
- Tested ALB Target Group health checks.
- Verified EC2 instance health checks.
- Tested Auto Scaling automatic instance replacement.
- Verified replacement instance health in Target Group.
- Tested CloudWatch alarm state transition.
- Verified SNS email notification delivery.

### Backend Health Check

```bash
curl http://localhost/api/health
```

Expected response:

```json
{
  "status": "ok",
  "service": "smart-hospital-api"
}
```

## Local Development Setup

### Requirements

- Node.js 20+
- MySQL 8+
- npm

### 1. Clone the Repository

```bash
git clone <YOUR_GITHUB_REPOSITORY_URL>
cd smart-hospital-management
```

### 2. Create the Database

Run the database schema:

```bash
mysql -u root -p < database/schema.sql
```

### 3. Backend Setup

```bash
cd backend
npm install
```

Copy `.env.example` to `.env` and configure the MySQL credentials and a strong random `JWT_SECRET`.

Start the backend:

```bash
npm run dev
```

Backend URL:

`http://localhost:5000`

Health Check:

`http://localhost:5000/api/health`

### 4. Frontend Setup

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
├── screenshots/
│   └── aws-architecture.png
│
├── .gitignore
└── README.md
```

## Learning Outcomes

Through this project, I gained practical experience with:

- AWS VPC and networking
- Amazon Linux and EC2 administration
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
- Automatic EC2 instance recovery

## Important Limitations

- This is a learning and demonstration project, not a production-ready healthcare system.
- Use synthetic/demo patient data only. Do not enter real patient medical information.
- No medical advice or clinical decision support is provided.
- Production deployment requires additional security, privacy, audit logging, validation, rate limiting, MFA, backups, encryption, key management, least-privilege access, and security testing.
- File uploads/S3 application integration, admin management UI, pagination, and detailed doctor/patient workflows are not included in the current application.
- EFS mounting on replacement ASG instances and application-level S3 integration require further verification.
- Never commit `.env` files, passwords, JWT secrets, private keys, or AWS credentials to GitHub.

## Project Status

**Learning Demo – AWS Multi-Tier Deployment and Infrastructure Testing**

Built to demonstrate practical knowledge of full-stack application deployment, AWS networking, cloud infrastructure, storage, monitoring, and automatic instance recovery.
