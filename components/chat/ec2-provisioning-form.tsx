"use client";

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { ShieldCheck, Server, Globe, HardDrive, Cpu } from 'lucide-react';

interface EC2FormValues {
  region: string;
  instanceType: string;
  volumeSize: number;
  instanceName: string;
  osType: string;
  vpcId: string;
  subnetId: string;
}

interface EC2ProvisioningFormProps {
  onSubmit: (formattedMessage: string) => void;
  defaultVpc?: string;
  defaultSubnet?: string;
  /** When provided, only fields in this list are rendered (camelCase keys of EC2FormValues) */
  requiredFields?: string[];
}

export function EC2ProvisioningForm({ onSubmit, defaultVpc = '', defaultSubnet = '', requiredFields }: EC2ProvisioningFormProps) {
  const [values, setValues] = useState<EC2FormValues>({
    region: 'us-east-1',
    instanceType: 't2.micro',
    volumeSize: 8,
    instanceName: '',
    osType: 'linux',
    vpcId: defaultVpc,
    subnetId: defaultSubnet,
  });

  const [isSubmitting, setIsSubmitting] = useState(false);

  // If requiredFields is specified and non-empty, only show those; otherwise show all
  const show = (field: keyof EC2FormValues) =>
    !requiredFields || requiredFields.length === 0 || requiredFields.includes(field);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    // Only include visible fields in the submission message
    const lines: string[] = [];
    if (show('region'))       lines.push(`- Region: ${values.region}`);
    if (show('instanceType')) lines.push(`- Instance Type: ${values.instanceType}`);
    if (show('volumeSize'))   lines.push(`- Root Volume Size: ${values.volumeSize}GB`);
    if (show('osType'))       lines.push(`- OS Type: ${values.osType}`);
    if (show('vpcId') && values.vpcId.trim()) lines.push(`- VPC ID: ${values.vpcId.trim()}`);
    if (show('subnetId') && values.subnetId.trim()) lines.push(`- Subnet ID: ${values.subnetId.trim()}`);
    if (show('instanceName')) lines.push(`- Instance Name: ${values.instanceName || 'AegisOps-Server'}`);

    onSubmit(lines.join('\n'));
  };

  const missingCount = requiredFields?.length ?? 7;
  const isMissingMode = requiredFields && requiredFields.length > 0;
  const subtitle = isMissingMode
    ? `Please provide the ${missingCount} missing value${missingCount > 1 ? 's' : ''} to continue`
    : 'Configure your virtual machine infrastructure';

  return (
    <Card className="w-full border-primary/20 bg-gradient-to-b from-card to-card/50 shadow-lg overflow-hidden">
      <CardHeader className="pb-4 border-b border-border/50">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center border border-primary/20">
            <Server className="h-5 w-5 text-primary" />
          </div>
          <div>
            <CardTitle className="text-lg">
              {isMissingMode ? 'Missing Details Required' : 'Provision AWS EC2 Instance'}
            </CardTitle>
            <CardDescription className="text-xs">{subtitle}</CardDescription>
          </div>
        </div>
      </CardHeader>
      <form onSubmit={handleSubmit}>
        <CardContent className="pt-6 space-y-6">

          {/* Region */}
          {show('region') && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Globe className="h-4 w-4 text-muted-foreground" />
                <Label htmlFor="region" className="text-sm font-medium">AWS Deployment Region</Label>
              </div>
              <Select value={values.region} onValueChange={(v) => setValues(prev => ({ ...prev, region: v }))}>
                <SelectTrigger id="region" className="h-11 bg-muted/30">
                  <SelectValue placeholder="Select Region" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="us-east-1">US East (N. Virginia)</SelectItem>
                  <SelectItem value="us-west-2">US West (Oregon)</SelectItem>
                  <SelectItem value="eu-central-1">Europe (Frankfurt)</SelectItem>
                  <SelectItem value="ap-southeast-1">Asia Pacific (Singapore)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Instance Type */}
          {show('instanceType') && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Cpu className="h-4 w-4 text-muted-foreground" />
                <Label htmlFor="instanceType" className="text-sm font-medium">Instance Specification</Label>
              </div>
              <Select value={values.instanceType} onValueChange={(v) => setValues(prev => ({ ...prev, instanceType: v }))}>
                <SelectTrigger id="instanceType" className="h-11 bg-muted/30">
                  <SelectValue placeholder="Select Type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="t2.micro">t2.micro (1 vCPU, 1 GiB RAM) - Free Tier</SelectItem>
                  <SelectItem value="t3.small">t3.small (2 vCPU, 2 GiB RAM)</SelectItem>
                  <SelectItem value="t3.medium">t3.medium (2 vCPU, 4 GiB RAM)</SelectItem>
                  <SelectItem value="t3.large">t3.large (2 vCPU, 8 GiB RAM)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          {/* OS Type */}
          {show('osType') && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Server className="h-4 w-4 text-muted-foreground" />
                <Label htmlFor="osType" className="text-sm font-medium">Operating System</Label>
              </div>
              <Select value={values.osType} onValueChange={(v) => setValues(prev => ({ ...prev, osType: v }))}>
                <SelectTrigger id="osType" className="h-11 bg-muted/30">
                  <SelectValue placeholder="Select OS" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="linux">Linux (Amazon Linux 2023)</SelectItem>
                  <SelectItem value="windows">Windows (Server 2022 Base)</SelectItem>
                  <SelectItem value="ubuntu">Ubuntu (22.04 LTS)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Volume Size */}
          {show('volumeSize') && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <HardDrive className="h-4 w-4 text-muted-foreground" />
                  <Label className="text-sm font-medium">Root Volume Storage</Label>
                </div>
                <span className="text-sm font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-md border border-primary/20">
                  {values.volumeSize} GB
                </span>
              </div>
              <div className="px-1">
                <Slider
                  value={[values.volumeSize]}
                  min={8}
                  max={100}
                  step={1}
                  onValueChange={([val]) => setValues(prev => ({ ...prev, volumeSize: val }))}
                  className="py-4"
                />
                <div className="flex justify-between text-[10px] text-muted-foreground font-mono">
                  <span>8 GB</span>
                  <span>100 GB</span>
                </div>
              </div>
            </div>
          )}

          {/* Instance Name */}
          {show('instanceName') && (
            <div className="space-y-3">
              <Label htmlFor="instanceName" className="text-sm font-medium">Instance Name (Resource Identity)</Label>
              <Input
                id="instanceName"
                placeholder="e.g. production-api-server"
                value={values.instanceName}
                onChange={(e) => setValues(prev => ({ ...prev, instanceName: e.target.value }))}
                className="h-11 bg-muted/30 border-dashed"
              />
              <p className="text-[10px] text-muted-foreground/70 italic">
                Leave blank to auto-generate a secure name.
              </p>
            </div>
          )}

          {/* VPC + Subnet IDs */}
          {(show('vpcId') || show('subnetId')) && (
            <div className={show('vpcId') && show('subnetId') ? 'grid grid-cols-2 gap-4' : ''}>
              {show('vpcId') && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <Globe className="h-4 w-4 text-muted-foreground" />
                    <Label htmlFor="vpcId" className="text-sm font-medium">VPC ID</Label>
                  </div>
                  <Input
                    id="vpcId"
                    placeholder="e.g. vpc-0abc1234def56789"
                    value={values.vpcId}
                    onChange={(e) => setValues(prev => ({ ...prev, vpcId: e.target.value }))}
                    className="h-11 bg-muted/30"
                  />
                </div>
              )}
              {show('subnetId') && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <Globe className="h-4 w-4 text-muted-foreground" />
                    <Label htmlFor="subnetId" className="text-sm font-medium">Subnet ID</Label>
                  </div>
                  <Input
                    id="subnetId"
                    placeholder="e.g. subnet-0abc1234def56789"
                    value={values.subnetId}
                    onChange={(e) => setValues(prev => ({ ...prev, subnetId: e.target.value }))}
                    className="h-11 bg-muted/30"
                  />
                </div>
              )}
            </div>
          )}

        </CardContent>
        <CardFooter className="pt-2 pb-6 flex flex-col gap-4">
          <Button
            type="submit"
            className="w-full h-11 transition-all hover:scale-[1.01] active:scale-[0.98] font-semibold flex items-center gap-2"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <div className="h-4 w-4 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
            ) : (
              <ShieldCheck className="h-4 w-4" />
            )}
            {isSubmitting ? 'Confirming...' : isMissingMode ? 'Submit Missing Values' : 'Provision Infrastructure'}
          </Button>
          <div className="flex items-center justify-center gap-1.5 text-[10px] text-muted-foreground uppercase tracking-wider">
            <div className="h-1 w-1 rounded-full bg-green-500" />
            Ready for deployment
          </div>
        </CardFooter>
      </form>
    </Card>
  );
}
